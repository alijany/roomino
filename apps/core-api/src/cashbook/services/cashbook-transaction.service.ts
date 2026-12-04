import { EntityManager } from '@mikro-orm/postgresql';
import { FilterQuery } from '@mikro-orm/core';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { dateToJalali } from '../../attendance/utils/attendance-time.util';
import { UserEntity } from '../../user/user.entity';
import { CashKind } from '../cashbook.constants';
import {
  CreateCashTransactionDto,
  ListCashTransactionsDto,
} from '../dtos/cashbook.dto';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashCategoryEntity } from '../entities/cash-category.entity';
import { CashCounterpartyEntity } from '../entities/cash-counterparty.entity';
import { normalizeName, pickNamesake } from '../utils/cashbook-name.util';
import { CashTagEntity } from '../entities/cash-tag.entity';
import { CashReconciliationEntity } from '../entities/cash-reconciliation.entity';
import { CashTransactionLineEntity } from '../entities/cash-transaction-line.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

/** Flat view of a transaction — what the API returns, no entity graph. */
export function toTransactionView(t: CashTransactionEntity) {
  return {
    id: t.id,
    kind: t.kind,
    date: t.date,
    periodYear: t.periodYear,
    periodMonth: t.periodMonth,
    amount: Number(t.amount),
    account: { id: t.account.id, name: t.account.name },
    toAccount: t.toAccount
      ? { id: t.toAccount.id, name: t.toAccount.name }
      : null,
    category: t.category
      ? {
          id: t.category.id,
          code: t.category.code,
          name: t.category.name,
          groupName: t.category.groupName,
        }
      : null,
    counterparty: t.counterparty
      ? { id: t.counterparty.id, name: t.counterparty.name }
      : null,
    payeeName: t.payeeName ?? null,
    accountNumber: t.accountNumber ?? null,
    nationalId: t.nationalId ?? null,
    description: t.description ?? null,
    reference: t.reference ?? null,
    paymentRequest: t.paymentRequest
      ? { id: t.paymentRequest.id, title: t.paymentRequest.title }
      : null,
    official: t.official,
    tags: t.tags.isInitialized()
      ? t.tags.getItems().map((tag) => ({ id: tag.id, name: tag.name }))
      : [],
    fromTasmino: !!t.importKey?.startsWith('tasmino:'),
    // Who recorded it; missing on older or system-made entries.
    createdBy: t.createdBy
      ? { id: t.createdBy.id, name: t.createdBy.name }
      : null,
    voided: t.voided,
    voidReason: t.voidReason ?? null,
    created_at: t.created_at,
  };
}

const POPULATE = [
  'account',
  'toAccount',
  'category',
  'counterparty',
  'tags',
  'paymentRequest',
  'createdBy',
] as const;

@Injectable()
export class CashbookTransactionService {
  constructor(private readonly em: EntityManager) {}

  async list(dto: ListCashTransactionsDto, canSeeUnofficial: boolean) {
    const where: FilterQuery<CashTransactionEntity> = {};
    const and: FilterQuery<CashTransactionEntity>[] = [];

    if (dto.voidedOnly) where.voided = true;
    else if (!dto.includeVoided) where.voided = false;
    if (dto.kind) where.kind = dto.kind;
    if (dto.accountIds?.length)
      and.push({
        $or: [
          { account: { $in: dto.accountIds } },
          { toAccount: { $in: dto.accountIds } },
        ],
      });
    if (dto.categoryIds?.length) where.category = { $in: dto.categoryIds };
    if (dto.counterpartyId) where.counterparty = dto.counterpartyId;
    if (dto.tagId) where.tags = { id: dto.tagId };
    if (dto.from || dto.to) {
      where.date = {
        ...(dto.from ? { $gte: dto.from } : {}),
        ...(dto.to ? { $lte: dto.to } : {}),
      };
    }
    if (dto.text?.trim()) {
      const like = `%${dto.text.trim()}%`;
      and.push({
        $or: [
          { description: { $ilike: like } },
          { reference: { $ilike: like } },
          { counterparty: { name: { $ilike: like } } },
          { payeeName: { $ilike: like } },
        ],
      });
    }
    if (!canSeeUnofficial) where.official = true;
    else if (dto.official !== undefined) where.official = dto.official;
    if (and.length) where.$and = and;

    const limit = dto.limit ?? 50;
    const [rows, total] = await this.em.findAndCount(
      CashTransactionEntity,
      where,
      {
        populate: POPULATE as never,
        orderBy: { date: 'DESC', id: 'DESC' },
        limit,
        offset: (dto.page ?? 0) * limit,
      },
    );

    // Totals of everything the filters match (not just this page); transfers
    // and voided rows are neither income nor expense.
    const counted = await this.em.find(
      CashTransactionEntity,
      {
        $and: [
          where,
          { voided: false, kind: { $in: [CashKind.IN, CashKind.OUT] } },
        ],
      },
      { fields: ['kind', 'amount'] },
    );
    const summary = { in: 0, out: 0 };
    for (const tx of counted) {
      summary[tx.kind === CashKind.IN ? 'in' : 'out'] += Number(tx.amount);
    }

    return {
      items: rows.map(toTransactionView),
      meta: { total, page: dto.page ?? 0, limit },
      summary,
    };
  }

  /** Checks a payload and resolves everything it points at. */
  private async resolve(
    dto: CreateCashTransactionDto,
    canSeeUnofficial: boolean,
  ) {
    if (dto.official === false && !canSeeUnofficial) {
      throw new ForbiddenException('ثبت تراکنش غیررسمی برای شما مجاز نیست');
    }

    const account = await this.activeAccount(dto.accountId, canSeeUnofficial);
    let toAccount: CashAccountEntity | undefined;
    let category: CashCategoryEntity | undefined;

    if (dto.kind === CashKind.TRANSFER) {
      if (!dto.toAccountId) {
        throw new BadRequestException('حساب مقصد را انتخاب کنید');
      }
      if (dto.toAccountId === dto.accountId) {
        throw new BadRequestException('حساب مبدأ و مقصد نباید یکی باشد');
      }
      toAccount = await this.activeAccount(dto.toAccountId, canSeeUnofficial);
    } else {
      if (!dto.categoryId) {
        throw new BadRequestException('سرفصل را انتخاب کنید');
      }
      category =
        (await this.em.findOne(CashCategoryEntity, { id: dto.categoryId })) ??
        undefined;
      if (!category || !category.active) {
        throw new BadRequestException('سرفصل نامعتبر است');
      }
      if (category.direction !== dto.kind) {
        throw new BadRequestException(
          'این سرفصل برای این نوع تراکنش قابل استفاده نیست',
        );
      }
    }

    const counterparty = await this.resolveCounterparty(dto);
    const jalali = dateToJalali(dto.date);
    const periodMonth = dto.periodMonth ?? jalali.month;
    if (periodMonth < 1 || periodMonth > 12) {
      throw new BadRequestException('ماه مالی نامعتبر است');
    }
    const tags = dto.tagIds?.length
      ? await this.em.find(CashTagEntity, { id: { $in: dto.tagIds } })
      : [];

    return {
      data: {
        kind: dto.kind,
        date: dto.date,
        periodYear: dto.periodYear ?? jalali.year,
        periodMonth,
        amount: dto.amount,
        account,
        toAccount,
        category,
        counterparty,
        // A typed name that matched nobody and is not to be kept.
        payeeName: counterparty
          ? undefined
          : dto.counterpartyName?.trim() || undefined,
        accountNumber: dto.accountNumber?.trim() || undefined,
        nationalId: dto.nationalId?.trim() || undefined,
        description: dto.description?.trim() || undefined,
        reference: dto.reference?.trim() || undefined,
        official: dto.official ?? true,
      },
      tags,
    };
  }

  async create(
    dto: CreateCashTransactionDto,
    user: UserEntity,
    canSeeUnofficial: boolean,
  ) {
    const { data, tags } = await this.resolve(dto, canSeeUnofficial);
    const tx = this.em.create(CashTransactionEntity, {
      ...data,
      createdBy: user,
    });
    tags.forEach((tag) => tx.tags.add(tag));
    await this.em.persistAndFlush(tx);
    await this.em.populate(tx, POPULATE as never);
    return toTransactionView(tx);
  }

  /** Correct a transaction that is still valid; a voided one stays as it was. */
  async update(
    id: number,
    dto: CreateCashTransactionDto,
    canSeeUnofficial: boolean,
  ) {
    const tx = await this.em.findOne(
      CashTransactionEntity,
      { id },
      { populate: POPULATE as never },
    );
    if (!tx || (!tx.official && !canSeeUnofficial)) {
      throw new NotFoundException('تراکنش یافت نشد');
    }
    if (tx.voided) {
      throw new BadRequestException('تراکنش باطل‌شده قابل ویرایش نیست');
    }
    const { data, tags } = await this.resolve(dto, canSeeUnofficial);
    this.em.assign(tx, {
      ...data,
      toAccount: data.toAccount ?? null,
      category: data.category ?? null,
      counterparty: data.counterparty ?? null,
      payeeName: data.payeeName ?? null,
      accountNumber: data.accountNumber ?? null,
      nationalId: data.nationalId ?? null,
      description: data.description ?? null,
      reference: data.reference ?? null,
    } as never);
    tx.tags.set(tags);
    await this.em.flush();
    await this.em.populate(tx, POPULATE as never, { refresh: true });
    return toTransactionView(tx);
  }

  async void(
    id: number,
    reason: string,
    user: UserEntity,
    canSeeUnofficial: boolean,
  ) {
    const tx = await this.em.findOne(
      CashTransactionEntity,
      { id },
      { populate: POPULATE as never },
    );
    if (!tx || (!tx.official && !canSeeUnofficial)) {
      throw new NotFoundException('تراکنش یافت نشد');
    }
    if (tx.voided)
      throw new BadRequestException('این تراکنش قبلاً باطل شده است');
    tx.voided = true;
    tx.voidReason = reason.trim();
    tx.voidedBy = user;
    await this.em.flush();
    return toTransactionView(tx);
  }

  /** The payments inside a batch brought in from the Tasmino panel. */
  async lines(id: number, canSeeUnofficial: boolean) {
    const tx = await this.em.findOne(CashTransactionEntity, { id });
    if (!tx || (!tx.official && !canSeeUnofficial)) {
      throw new NotFoundException('تراکنش یافت نشد');
    }
    const rows = await this.em.find(
      CashTransactionLineEntity,
      { transaction: id },
      { orderBy: { id: 'ASC' } },
    );
    return {
      items: rows.map((l) => ({
        id: l.id,
        sourceId: l.sourceId.replace('tasmino:', ''),
        payee: l.payee ?? null,
        amount: Number(l.amount),
        note: l.note ?? null,
        operator: l.operator ?? null,
        createdAt: l.sourceCreatedAt ?? null,
      })),
    };
  }

  /** Balance of every account today: opening balance plus everything that moved. */
  async balances(canSeeUnofficial: boolean) {
    const accounts = await this.em.find(
      CashAccountEntity,
      canSeeUnofficial ? {} : { official: true },
      { orderBy: { name: 'ASC' } },
    );
    const rows = await this.em.find(CashTransactionEntity, { voided: false });
    const delta = new Map<number, number>();
    const add = (id: number, value: number) =>
      delta.set(id, (delta.get(id) ?? 0) + value);

    for (const tx of rows) {
      const amount = Number(tx.amount);
      const accountId = tx.account.id;
      if (tx.kind === CashKind.IN) add(accountId, amount);
      else add(accountId, -amount);
      if (tx.kind === CashKind.TRANSFER && tx.toAccount) {
        add(tx.toAccount.id, amount);
      }
    }

    // Latest bank check per account, compared with the ledger as it stands now.
    const checks = await this.em.find(
      CashReconciliationEntity,
      {},
      { orderBy: { date: 'DESC' } },
    );
    const lastCheck = new Map<number, CashReconciliationEntity>();
    for (const check of checks) {
      if (!lastCheck.has(check.account.id))
        lastCheck.set(check.account.id, check);
    }
    const bookOn = (accountId: number, opening: number, date: string) => {
      let sum = opening;
      for (const tx of rows) {
        if (tx.date > date) continue;
        const amount = Number(tx.amount);
        if (tx.account.id === accountId) {
          sum += tx.kind === CashKind.IN ? amount : -amount;
        }
        if (tx.kind === CashKind.TRANSFER && tx.toAccount?.id === accountId) {
          sum += amount;
        }
      }
      return sum;
    };

    return accounts.map((account) => {
      const check = lastCheck.get(account.id);
      const last = check
        ? {
            date: check.date,
            bankBalance: Number(check.bankBalance),
            difference:
              Number(check.bankBalance) -
              bookOn(account.id, Number(account.openingBalance), check.date),
          }
        : null;
      return {
        last,
        id: account.id,
        name: account.name,
        type: account.type,
        bankName: account.bankName ?? null,
        active: account.active,
        official: account.official,
        openingBalance: Number(account.openingBalance),
        balance: Number(account.openingBalance) + (delta.get(account.id) ?? 0),
      };
    });
  }

  private async activeAccount(id: number, canSeeUnofficial: boolean) {
    const account = await this.em.findOne(CashAccountEntity, { id });
    if (
      !account ||
      !account.active ||
      (!account.official && !canSeeUnofficial)
    ) {
      throw new BadRequestException('حساب نامعتبر یا غیرفعال است');
    }
    return account;
  }

  private async resolveCounterparty(dto: CreateCashTransactionDto) {
    if (dto.counterpartyId) {
      const found = await this.em.findOne(CashCounterpartyEntity, {
        id: dto.counterpartyId,
      });
      if (!found) throw new BadRequestException('طرف‌حساب نامعتبر است');
      return found;
    }
    const name = dto.counterpartyName?.trim();
    if (!name) return undefined;
    const key = normalizeName(name);
    const namesakes = (await this.em.find(CashCounterpartyEntity, {})).filter(
      (c) => normalizeName(c.name) === key,
    );
    const existing = pickNamesake(namesakes, dto);
    if (existing) return existing;
    if (!dto.saveCounterparty) return undefined;
    const created = this.em.create(CashCounterpartyEntity, {
      name,
      official: dto.official ?? true,
      accountNumber: dto.accountNumber?.trim() || undefined,
      nationalId: dto.nationalId?.trim() || undefined,
    });
    this.em.persist(created);
    return created;
  }
}
