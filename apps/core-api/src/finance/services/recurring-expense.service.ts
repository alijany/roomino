import { EntityRepository, FilterQuery, QueryOrder } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepositoryService } from '../../libs/orm/orm.repository.service.base';
import { UserEntity } from '../../user/user.entity';
import {
  CreateRecurringExpenseDto,
  ListRecurringDto,
  UpdateRecurringExpenseDto,
} from '../dtos/recurring-expense.dto';
import { RecurringExpenseEntity } from '../entities/recurring-expense.entity';
import { BillingCalendar } from '../finance.constants';
import { daysUntil, isDue } from '../utils/recurrence.util';
import { FinanceNotificationService } from './finance-notification.service';
import { PaymentRequestService } from './payment-request.service';

const POPULATE = ['owner'] as never;

@Injectable()
export class RecurringExpenseService extends BaseRepositoryService<RecurringExpenseEntity> {
  private readonly logger = new Logger(RecurringExpenseService.name);

  constructor(
    @InjectRepository(RecurringExpenseEntity)
    protected repository: EntityRepository<RecurringExpenseEntity>,
    private readonly requests: PaymentRequestService,
    private readonly notifications: FinanceNotificationService,
  ) {
    super(repository);
  }

  // --- reads ----------------------------------------------------------------

  async listPaginated(query: ListRecurringDto) {
    const page = query.page ?? 0;
    const limit = query.limit ?? 20;
    const state = query.state ?? 'active';
    const filters: Record<string, unknown>[] = [];

    if (state !== 'all') filters.push({ active: state === 'active' });
    if (query.cycle) filters.push({ cycle: query.cycle });
    if (query.ownerId) filters.push({ owner: query.ownerId });
    if (query.text) {
      const like = { $ilike: `%${query.text}%` };
      filters.push({ $or: [{ title: like }, { description: like }] });
    }
    if (query.dueFrom || query.dueTo) {
      filters.push({
        nextDueDate: {
          ...(query.dueFrom ? { $gte: new Date(query.dueFrom) } : {}),
          ...(query.dueTo ? { $lte: new Date(query.dueTo) } : {}),
        },
      });
    }
    // Being due or queued is worked out, not stored: pick the ids first.
    if (query.payment) {
      filters.push({ id: { $in: await this.idsByPayment(query.payment) } });
    }

    const [items, total] = await this.findAll(
      (filters.length
        ? { $and: filters }
        : {}) as FilterQuery<RecurringExpenseEntity>,
      {
        orderBy: { nextDueDate: QueryOrder.ASC },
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

  private async idsByPayment(payment: string, now: Date = new Date()) {
    const [schedules] = await this.findAll({});
    const pending = await this.pendingRequests(schedules.map((s) => s.id));

    return schedules
      .filter((schedule) =>
        payment === 'queued'
          ? pending.has(schedule.id)
          : isDue(schedule, now) ||
            (schedule.active && pending.has(schedule.id)),
      )
      .map((schedule) => schedule.id);
  }

  /** Whoever owns a schedule, for the «مسئول» filter. */
  async owners(text?: string) {
    const [schedules] = await this.findAll(
      (text
        ? { owner: { name: { $ilike: `%${text}%` } } }
        : {}) as FilterQuery<RecurringExpenseEntity>,
      { populate: POPULATE },
    );
    const people = new Map(schedules.map((s) => [s.owner.id, s.owner]));
    return [...people.values()];
  }

  async getOrFail(id: number): Promise<RecurringExpenseEntity> {
    const schedule = await this.findOne(
      { id },
      {
        populate: POPULATE,
      },
    );

    if (!schedule) {
      throw new NotFoundException('هزینه دوره‌ای یافت نشد');
    }

    return schedule;
  }

  // --- writes ---------------------------------------------------------------

  async createSchedule(dto: CreateRecurringExpenseDto, callerId: number) {
    return this.create({
      title: dto.title,
      amountMinor: dto.amountMinor,
      currency: dto.currency,
      cycle: dto.cycle,
      cycleDays: dto.cycleDays,
      calendar: dto.calendar ?? BillingCalendar.JALALI,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      nextDueDate: new Date(dto.nextDueDate),
      endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      reminderDays: dto.reminderDays ?? [30, 14, 7, 1],
      leadDays: dto.leadDays ?? 4,
      // Whoever registers it usually owns it; an admin can reassign later.
      owner: this.em.getReference(UserEntity, dto.ownerId ?? callerId),
      description: dto.description,
      active: dto.active ?? true,
    });
  }

  async updateSchedule(id: number, dto: UpdateRecurringExpenseDto) {
    await this.getOrFail(id);

    const { ownerId, startDate, nextDueDate, endDate, ...rest } = dto;

    return this.updateOne(
      { id },
      {
        ...rest,
        ...(ownerId
          ? { owner: this.em.getReference(UserEntity, ownerId) }
          : {}),
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(nextDueDate ? { nextDueDate: new Date(nextDueDate) } : {}),
        ...(endDate !== undefined
          ? { endDate: endDate ? new Date(endDate) : null }
          : {}),
        // Any edit to timing invalidates which reminder was last sent.
        ...(nextDueDate ? { lastReminderDaysSent: null } : {}),
      },
    );
  }

  /**
   * Schedules are referenced by the requests they produced, so one that has
   * generated anything is deactivated rather than deleted.
   */
  async removeSchedule(id: number): Promise<{ deactivated: boolean }> {
    await this.getOrFail(id);

    const generated = await this.requests.count({
      recurringSource: id,
    } as never);

    if (generated > 0) {
      await this.updateOne({ id }, { active: false });
      return { deactivated: true };
    }

    await this.em.nativeDelete(RecurringExpenseEntity, { id });
    return { deactivated: false };
  }

  /**
   * The request to pay, raised when someone presses «پرداخت» — never on its
   * own. While one is still unpaid that one is opened, unless what it pays for
   * was changed before any money moved. The schedule does not move here; it
   * moves when the cycle's request is paid in full.
   */
  async createRequestNow(
    id: number,
    coversCycle?: boolean,
  ): Promise<{ id: number }> {
    const schedule = await this.getOrFail(id);
    const pending = (await this.requests.pendingBySchedule([id])).get(id);
    const keep =
      pending &&
      (pending.partlyPaid ||
        coversCycle === undefined ||
        coversCycle === pending.coversCycle);

    if (keep) return { id: pending.id };

    if (!schedule.active) {
      throw new ConflictException('این هزینه دوره‌ای غیرفعال است');
    }

    const covers = coversCycle ?? true;
    // A payment of its own is dated today, so the coming cycle stays unpaid.
    const request = await this.requests.createFromSchedule(
      schedule,
      covers ? schedule.nextDueDate : new Date(),
      covers,
    );
    // The one it replaces goes off the queue.
    if (pending) await this.requests.removeRequest(pending.id);

    return { id: request.id };
  }

  // --- due --------------------------------------------------------------

  private async activeSchedules() {
    const [schedules] = await this.findAll(
      { active: true } as FilterQuery<RecurringExpenseEntity>,
      { populate: POPULATE },
    );
    return schedules;
  }

  async history(id: number) {
    await this.getOrFail(id);
    return this.requests.historyOf(id);
  }

  /** Unpaid requests, by recurring expense. */
  pendingRequests(scheduleIds: number[]) {
    return this.requests.pendingBySchedule(scheduleIds);
  }

  /** Waiting to be paid: a request in the queue, within lead time, or past due. */
  async dueCount(now: Date = new Date()): Promise<number> {
    return (await this.idsByPayment('due', now)).length;
  }

  /**
   * The daily job: for each cycle one notice `leadDays` before it is due and
   * one on the last day (or the first run after it). `lastReminderDaysSent` is
   * empty before either, the days left after the first and 0 after the second.
   */
  async runDailyCycle(now: Date = new Date()): Promise<{ reminded: number }> {
    let reminded = 0;

    for (const schedule of await this.activeSchedules()) {
      const days = daysUntil(schedule.nextDueDate, now);
      const sent = schedule.lastReminderDaysSent;
      if (sent === 0 || (days > 0 && (sent != null || !isDue(schedule, now)))) {
        continue;
      }

      try {
        if (days > 0) {
          // Not marked when no group heard it, so it is tried again tomorrow.
          if (!(await this.notifications.notifyRecurringSoon(schedule))) {
            continue;
          }
        } else {
          await this.notifications.notifyRecurringDue(schedule);
        }
        await this.updateOne(
          { id: schedule.id },
          { lastReminderDaysSent: Math.max(0, days) },
        );
        reminded += 1;
      } catch (error) {
        // One broken schedule must not stop the rest of the run.
        this.logger.error(
          `یادآوری هزینه دوره‌ای ${schedule.id} ناموفق بود: ${error?.message}`,
        );
      }
    }

    return { reminded };
  }
}
