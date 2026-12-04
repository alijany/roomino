import { EntityRepository, FilterQuery, QueryOrder } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CashbookTelegramService } from '../../cashbook/services/cashbook-telegram.service';
import { CashTransactionEntity } from '../../cashbook/entities/cash-transaction.entity';
import { BaseRepositoryService } from '../../libs/orm/orm.repository.service.base';
import { Role, expandRoles } from '../../roles/roles.constants';
import { UserEntity } from '../../user/user.entity';
import {
  ListPaymentRequestsDto,
  PaymentRequestDto,
} from '../dtos/payment-request.dto';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { RecurringExpenseEntity } from '../entities/recurring-expense.entity';
import { Currency, PaymentRequestStatus } from '../finance.constants';
import { assertSafeAmount, readBigint } from '../utils/money.util';
import { linkSiteName } from '../utils/page-title.util';
import { advanceDueDate } from '../utils/recurrence.util';

const POPULATE = ['requester', 'attachments', 'recurringSource'] as never;

export interface PendingRequest {
  id: number;
  coversCycle: boolean;
  dueDate: Date;
  /** Money has moved on it, so what it pays for is settled. */
  partlyPaid: boolean;
}

@Injectable()
export class PaymentRequestService extends BaseRepositoryService<PaymentRequestEntity> {
  constructor(
    @InjectRepository(PaymentRequestEntity)
    protected repository: EntityRepository<PaymentRequestEntity>,
    private readonly financeGroup: CashbookTelegramService,
  ) {
    super(repository);
  }

  hasRole(user: UserEntity, role: Role): boolean {
    return expandRoles(
      user.roles?.getItems().map((entry) => entry.role) ?? [],
    ).includes(role);
  }

  // --- reads ----------------------------------------------------------------

  async list(
    query: ListPaymentRequestsDto,
    scope?: FilterQuery<PaymentRequestEntity>,
  ) {
    const page = query.page ?? 0;
    const limit = query.limit ?? 20;
    const filters: Record<string, unknown>[] = [];
    if (scope) filters.push(scope as Record<string, unknown>);

    if (query.status?.length) filters.push({ status: { $in: query.status } });
    if (query.requesterId) filters.push({ requester: query.requesterId });
    if (query.text) {
      const like = { $ilike: `%${query.text}%` };
      filters.push({ $or: [{ title: like }, { description: like }] });
    }
    if (query.createdFrom || query.createdTo) {
      filters.push({
        created_at: {
          ...(query.createdFrom ? { $gte: new Date(query.createdFrom) } : {}),
          ...(query.createdTo ? { $lte: new Date(query.createdTo) } : {}),
        },
      });
    }

    const [items, total] = await this.findAll(
      (filters.length
        ? { $and: filters }
        : {}) as FilterQuery<PaymentRequestEntity>,
      {
        // Waiting ones first: «approved» sorts before «paid».
        orderBy: [
          { status: QueryOrder.ASC },
          { created_at: QueryOrder.DESC },
          { id: QueryOrder.DESC },
        ],
        limit,
        offset: page * limit,
        populate: POPULATE,
      },
    );

    return {
      items,
      meta: { page, limit, total, pageCount: Math.ceil(total / limit) },
    };
  }

  /** How many are waiting to be paid. */
  async countReady() {
    return this.em.count(PaymentRequestEntity, {
      status: PaymentRequestStatus.APPROVED,
    });
  }

  async getOrFail(id: number): Promise<PaymentRequestEntity> {
    const request = await this.findOne({ id }, { populate: POPULATE });

    if (!request) {
      throw new NotFoundException('درخواست پرداخت یافت نشد');
    }

    return request;
  }

  /** The ledger entries paid against these requests, voided ones left out. */
  async cashTransactionsFor(requestIds: number[]) {
    if (requestIds.length === 0) return [];

    return this.em.find(
      CashTransactionEntity,
      { paymentRequest: { $in: requestIds }, voided: false },
      {
        orderBy: { date: 'ASC', id: 'ASC' },
        populate: ['account', 'category', 'counterparty', 'createdBy'] as never,
      },
    );
  }

  /** People who have raised a request, for the «ثبت‌کننده» filter. */
  async requesters(text?: string) {
    const requests = await this.em.find(
      PaymentRequestEntity,
      text ? { requester: { name: { $ilike: `%${text}%` } } } : {},
      { populate: ['requester'] as never, fields: ['requester'] as never },
    );
    const people = new Map(requests.map((r) => [r.requester.id, r.requester]));
    return [...people.values()];
  }

  // --- writes ---------------------------------------------------------------

  /** What the form says, as columns. The amount may be unknown. */
  private async fields(dto: PaymentRequestDto, before?: PaymentRequestEntity) {
    if (dto.amountMinor !== undefined) {
      assertSafeAmount(dto.amountMinor);
    }

    // A link names itself; one left unchanged keeps the name it got.
    const linked =
      !dto.title?.trim() && dto.link
        ? before?.link === dto.link
          ? before.title
          : (await linkSiteName(dto.link)) || new URL(dto.link).hostname
        : undefined;

    return {
      title:
        dto.title?.trim() ||
        linked ||
        dto.description?.trim().split('\n')[0].slice(0, 80) ||
        'درخواست پرداخت',
      description: dto.description?.trim() || null,
      amountMinor: dto.amountMinor ?? 0,
      link: dto.link ?? null,
      currency: dto.currency ?? Currency.IRR,
      accountName: dto.accountName?.trim() || null,
      accountNumber: dto.accountNumber?.trim() || null,
      official: dto.official ?? false,
    };
  }

  async createRequest(
    user: UserEntity,
    dto: PaymentRequestDto,
    selfService = false,
  ) {
    const request = await this.create({
      ...(await this.fields(dto)),
      selfService,
      requester: this.em.getReference(UserEntity, user.id),
      dueDate: new Date(),
    });

    const saved = await this.getOrFail(request.id);
    // Not awaited: Telegram being slow or down must not hold up the request.
    this.financeGroup.newRequest(
      {
        id: saved.id,
        title: saved.title,
        amountRial:
          saved.currency === Currency.IRR ? readBigint(saved.amountMinor) : 0,
        requester: saved.requester.name,
        link: saved.link,
      },
      dto.fileCount,
    );

    return saved;
  }

  /** A request can be changed or removed until money moves on it. */
  private async untouchedOrFail(id: number) {
    const request = await this.getOrFail(id);
    const paid = await this.cashTransactionsFor([id]);

    if (request.status !== PaymentRequestStatus.APPROVED || paid.length > 0) {
      throw new ConflictException('بعد از پرداخت، تغییر یا حذف ممکن نیست');
    }

    return request;
  }

  async updateRequest(id: number, dto: PaymentRequestDto) {
    const before = await this.untouchedOrFail(id);
    await this.updateOne({ id }, await this.fields(dto, before));

    return this.getOrFail(id);
  }

  /** Taken off the list but kept on record. */
  async removeRequest(id: number) {
    await this.untouchedOrFail(id);
    await this.updateOne({ id }, { status: PaymentRequestStatus.CANCELLED });
  }

  /**
   * The cycle this request pays is settled, so its recurring expense moves to
   * the next one. Nothing moves if the schedule's date was changed meanwhile.
   */
  private async moveScheduleOn(request: PaymentRequestEntity) {
    const schedule = request.recurringSource;

    if (
      !schedule ||
      !request.coversCycle ||
      schedule.nextDueDate.getTime() !== request.dueDate.getTime()
    ) {
      return;
    }

    const advance = (from: Date) =>
      advanceDueDate(
        from,
        schedule.cycle,
        schedule.calendar,
        schedule.cycleDays,
      );

    let next = advance(schedule.nextDueDate);
    // Cycles already raised or paid are not asked for again.
    for (;;) {
      const raised = await this.findCycle(schedule.id, next);
      if (!raised || raised.status === PaymentRequestStatus.CANCELLED) break;
      next = advance(next);
    }

    schedule.nextDueDate = next;
    schedule.lastReminderDaysSent = null as never;
    // Past its end date it stops on its own.
    if (schedule.endDate && next > schedule.endDate) schedule.active = false;

    await this.em.flush();
  }

  /** The oldest unpaid request of each of these recurring expenses. */
  async pendingBySchedule(scheduleIds: number[]) {
    const pending = new Map<number, PendingRequest>();
    if (scheduleIds.length === 0) return pending;

    const requests = await this.em.find(
      PaymentRequestEntity,
      {
        recurringSource: { $in: scheduleIds },
        status: PaymentRequestStatus.APPROVED,
      },
      { orderBy: { dueDate: QueryOrder.ASC } },
    );
    const paid = await this.cashTransactionsFor(requests.map((r) => r.id));
    const started = new Set(paid.map((t) => t.paymentRequest!.id));

    for (const request of requests) {
      const scheduleId = request.recurringSource!.id;
      if (!pending.has(scheduleId)) {
        pending.set(scheduleId, {
          id: request.id,
          coversCycle: request.coversCycle,
          dueDate: request.dueDate,
          partlyPaid: started.has(request.id),
        });
      }
    }

    return pending;
  }

  /** Every cycle of one recurring expense, newest first, with what was paid. */
  async historyOf(scheduleId: number) {
    const requests = await this.em.find(
      PaymentRequestEntity,
      {
        recurringSource: scheduleId,
        status: { $ne: PaymentRequestStatus.CANCELLED },
      },
      { orderBy: { created_at: QueryOrder.DESC, id: QueryOrder.DESC } },
    );
    const transactions = await this.cashTransactionsFor(
      requests.map((r) => r.id),
    );

    return requests.map((request) => {
      const own = transactions.filter(
        (t) => t.paymentRequest!.id === request.id,
      );
      return {
        id: request.id,
        status: request.status,
        dueDate: request.coversCycle ? request.dueDate : undefined,
        paid: own.reduce((sum, t) => sum + Number(t.amount), 0),
        // The last payment's own date, not when it was typed in.
        paidOn: own.at(-1)?.date,
        accounts: [...new Set(own.map((t) => t.account?.name).filter(Boolean))],
      };
    });
  }

  /** The request already on record for one cycle, removed ones included. */
  async findCycle(scheduleId: number, dueDate: Date) {
    return this.findOne({
      recurringSource: scheduleId,
      dueDate,
    } as FilterQuery<PaymentRequestEntity>);
  }

  async assertCanAttach(id: number) {
    const request = await this.getOrFail(id);

    if (request.status === PaymentRequestStatus.CANCELLED) {
      throw new ConflictException('این درخواست حذف شده است');
    }
  }

  /**
   * Ties a ledger entry to the request it paid (part of). The request stays
   * payable until one of them is marked as finishing it.
   */
  async linkCashTransaction(
    id: number,
    cashTransactionId: number,
    settles: boolean,
  ) {
    const request = await this.getOrFail(id);

    if (request.status !== PaymentRequestStatus.APPROVED) {
      throw new ConflictException('این درخواست آماده پرداخت نیست');
    }

    const transaction = await this.em.findOne(CashTransactionEntity, {
      id: cashTransactionId,
    });

    if (!transaction || transaction.voided || transaction.kind !== 'out') {
      throw new BadRequestException('تراکنش پرداخت معتبر نیست');
    }

    if (transaction.paymentRequest && transaction.paymentRequest.id !== id) {
      throw new ConflictException('این تراکنش برای درخواست دیگری ثبت شده است');
    }

    transaction.paymentRequest = this.em.getReference(PaymentRequestEntity, id);
    await this.em.flush();

    if (settles) {
      const paid = await this.cashTransactionsFor([id]);

      await this.updateOne(
        { id },
        {
          status: PaymentRequestStatus.PAID,
          paidAt: new Date(),
          // Raised from a picture alone: what was paid tells the amount.
          ...(readBigint(request.amountMinor) === 0
            ? {
                amountMinor: paid.reduce((sum, t) => sum + Number(t.amount), 0),
                currency: Currency.IRR,
              }
            : {}),
        },
      );
    }

    if (settles) await this.moveScheduleOn(request);

    return this.getOrFail(id);
  }

  /**
   * The request for one cycle of a recurring expense, one per (recurringSource,
   * dueDate) pair. A removed one comes back with the schedule's current figures.
   */
  async createFromSchedule(
    schedule: RecurringExpenseEntity,
    dueDate: Date,
    coversCycle = true,
  ) {
    const figures = {
      title: schedule.title,
      description: schedule.description,
      amountMinor: readBigint(schedule.amountMinor),
      currency: schedule.currency,
      coversCycle,
    };
    const existing = await this.findCycle(schedule.id, dueDate);

    if (existing?.status === PaymentRequestStatus.PAID) {
      throw new ConflictException('این دوره قبلاً پرداخت شده است');
    }

    if (existing) {
      await this.updateOne(
        { id: existing.id },
        { ...figures, status: PaymentRequestStatus.APPROVED },
      );
      return this.getOrFail(existing.id);
    }

    const created = await this.create({
      ...figures,
      requester: this.em.getReference(UserEntity, schedule.owner.id),
      dueDate,
      recurringSource: this.em.getReference(
        RecurringExpenseEntity,
        schedule.id,
      ),
    });

    return this.getOrFail(created.id);
  }
}
