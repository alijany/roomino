import { EntityManager } from '@mikro-orm/postgresql';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserEntity } from '../../user/user.entity';
import { CashKind } from '../cashbook.constants';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashReconciliationEntity } from '../entities/cash-reconciliation.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';
import { DailyBalancesDto, ReconcileAccountDto } from '../dtos/cashbook.dto';

/** How a transaction moves one particular account. */
const effect = (tx: CashTransactionEntity, accountId: number) => {
  const amount = Number(tx.amount);
  if (tx.kind === CashKind.TRANSFER) {
    if (tx.account.id === accountId)
      return { out: amount, in: 0, transfer: true };
    return { out: 0, in: amount, transfer: true };
  }
  return tx.kind === CashKind.IN
    ? { out: 0, in: amount, transfer: false }
    : { out: amount, in: 0, transfer: false };
};

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Day-by-day balance of one account, and checking it against the bank. */
@Injectable()
export class CashbookAccountService {
  constructor(private readonly em: EntityManager) {}

  async daily(id: number, dto: DailyBalancesDto, canSeeUnofficial: boolean) {
    const account = await this.account(id, canSeeUnofficial);
    if (dto.from > dto.to)
      throw new BadRequestException('بازهٔ تاریخ نامعتبر است');
    if (addDays(dto.from, 400) < dto.to) {
      throw new BadRequestException('بازهٔ تاریخ بیش از حد بزرگ است');
    }

    const rows = await this.touching(id, { $lte: dto.to });
    let opening = Number(account.openingBalance);
    const byDay = new Map<
      string,
      {
        in: number;
        out: number;
        transferIn: number;
        transferOut: number;
        count: number;
      }
    >();

    for (const tx of rows) {
      const e = effect(tx, id);
      if (tx.date < dto.from) {
        opening += e.in - e.out;
        continue;
      }
      const day = byDay.get(tx.date) ?? {
        in: 0,
        out: 0,
        transferIn: 0,
        transferOut: 0,
        count: 0,
      };
      if (e.transfer) {
        day.transferIn += e.in;
        day.transferOut += e.out;
      } else {
        day.in += e.in;
        day.out += e.out;
      }
      day.count += 1;
      byDay.set(tx.date, day);
    }

    const checks = await this.em.find(
      CashReconciliationEntity,
      { account: id, date: { $gte: dto.from, $lte: dto.to } },
      { orderBy: { date: 'ASC' } },
    );

    const days: Array<Record<string, unknown>> = [];
    let running = opening;
    for (let date = dto.from; date <= dto.to; date = addDays(date, 1)) {
      const d = byDay.get(date);
      running +=
        (d?.in ?? 0) +
        (d?.transferIn ?? 0) -
        (d?.out ?? 0) -
        (d?.transferOut ?? 0);
      const check = checks.find((c) => c.date === date);
      days.push({
        date,
        in: d?.in ?? 0,
        out: d?.out ?? 0,
        transferIn: d?.transferIn ?? 0,
        transferOut: d?.transferOut ?? 0,
        count: d?.count ?? 0,
        closing: running,
        reconciliation: check
          ? {
              id: check.id,
              bankBalance: Number(check.bankBalance),
              difference: Number(check.bankBalance) - running,
              note: check.note ?? null,
            }
          : null,
      });
    }

    return {
      account: this.view(account),
      opening,
      closing: running,
      days,
      last: await this.lastCheck(id),
    };
  }

  async reconcile(
    id: number,
    dto: ReconcileAccountDto,
    user: UserEntity,
    canSeeUnofficial: boolean,
  ) {
    const account = await this.account(id, canSeeUnofficial);
    const book = await this.balanceAt(account, dto.date);
    let check = await this.em.findOne(CashReconciliationEntity, {
      account: id,
      date: dto.date,
    });
    if (check) {
      check.bankBalance = dto.bankBalance;
      check.bookBalance = book;
      check.note = dto.note?.trim() || undefined;
      check.createdBy = user;
    } else {
      check = this.em.create(CashReconciliationEntity, {
        account,
        date: dto.date,
        bankBalance: dto.bankBalance,
        bookBalance: book,
        note: dto.note?.trim() || undefined,
        createdBy: user,
      });
    }
    await this.em.persistAndFlush(check);
    return {
      id: check.id,
      date: check.date,
      bankBalance: dto.bankBalance,
      bookBalance: book,
      difference: dto.bankBalance - book,
    };
  }

  async removeCheck(
    accountId: number,
    checkId: number,
    canSeeUnofficial: boolean,
  ) {
    await this.account(accountId, canSeeUnofficial);
    const check = await this.em.findOne(CashReconciliationEntity, {
      id: checkId,
      account: accountId,
    });
    if (!check) throw new NotFoundException('مورد یافت نشد');
    await this.em.removeAndFlush(check);
    return { ok: true };
  }

  /** The latest check of an account, compared with the ledger as it stands now. */
  private async lastCheck(id: number) {
    const check = await this.em.findOne(
      CashReconciliationEntity,
      { account: id },
      { orderBy: { date: 'DESC' } },
    );
    if (!check) return null;
    const account = await this.em.findOneOrFail(CashAccountEntity, { id });
    const book = await this.balanceAt(account, check.date);
    return {
      id: check.id,
      date: check.date,
      bankBalance: Number(check.bankBalance),
      bookBalance: book,
      difference: Number(check.bankBalance) - book,
    };
  }

  private async balanceAt(account: CashAccountEntity, date: string) {
    const rows = await this.touching(account.id, { $lte: date });
    return rows.reduce((sum, tx) => {
      const e = effect(tx, account.id);
      return sum + e.in - e.out;
    }, Number(account.openingBalance));
  }

  private touching(id: number, date: { $lte: string }) {
    return this.em.find(CashTransactionEntity, {
      voided: false,
      date,
      $or: [{ account: id }, { toAccount: id }],
    });
  }

  private async account(id: number, canSeeUnofficial: boolean) {
    const account = await this.em.findOne(CashAccountEntity, { id });
    if (!account || (!account.official && !canSeeUnofficial)) {
      throw new NotFoundException('حساب یافت نشد');
    }
    return account;
  }

  private view(a: CashAccountEntity) {
    return {
      id: a.id,
      name: a.name,
      type: a.type,
      bankName: a.bankName ?? null,
      accountNumber: a.accountNumber ?? null,
      official: a.official,
      active: a.active,
      openingBalance: Number(a.openingBalance),
    };
  }
}
