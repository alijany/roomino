import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import {
  dateToJalali,
  jalaliToDate,
} from '../../attendance/utils/attendance-time.util';
import { normalizeNumbers } from '../../libs/utils/pipe.normalizeNumbers';
import { UserEntity } from '../../user/user.entity';
import { AFFILIATE_CODE_MAP, PARTNER_CODES } from '../cashbook.catalog';
import {
  AFFILIATE_TAG,
  CashAccountType,
  CashCounterpartyKind,
} from '../cashbook.constants';
import { ImportCashDto } from '../dtos/cashbook.dto';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashCategoryEntity } from '../entities/cash-category.entity';
import { CashCounterpartyEntity } from '../entities/cash-counterparty.entity';
import { CashTagEntity } from '../entities/cash-tag.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

const RIAL_PER_TOMAN = 10;

/** Persian/Arabic letter variants and zero-width characters, for matching names. */
const clean = (value?: string) =>
  normalizeNumbers(value ?? '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[‌‏‎]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const accountTypeOf = (name: string) =>
  /پس\s?انداز|کوتاه\s?مدت|سپرده/.test(name)
    ? CashAccountType.SAVINGS
    : /صندوق/.test(name)
    ? CashAccountType.FUND
    : /تنخواه/.test(name)
    ? CashAccountType.PETTY
    : CashAccountType.CURRENT;

/**
 * Brings the old finance sheet in. It is meant to be run once with the sheet
 * pasted, and is safe to repeat: rows already imported are recognised and skipped.
 */
@Injectable()
export class CashbookImportService {
  constructor(private readonly em: EntityManager) {}

  async run(dto: ImportCashDto, user: UserEntity) {
    const problems: Array<{ row: number; message: string }> = [];
    const seen = new Map<string, number>();
    const dryRun = dto.dryRun ?? true;

    const categories = new Map(
      (await this.em.find(CashCategoryEntity, {})).map((c) => [c.code, c]),
    );
    const accounts = new Map(
      (await this.em.find(CashAccountEntity, {})).map((a) => [
        clean(a.name),
        a,
      ]),
    );
    const counterparties = new Map(
      (await this.em.find(CashCounterpartyEntity, {})).map((c) => [
        clean(c.name),
        c,
      ]),
    );
    const existingKeys = new Set(
      (
        await this.em.find(
          CashTransactionEntity,
          { importKey: { $ne: null } },
          { fields: ['importKey'] },
        )
      ).map((t) => t.importKey),
    );
    let affiliateTag = await this.em.findOne(CashTagEntity, {
      name: AFFILIATE_TAG,
    });

    const createdAccounts = new Set<string>();
    const createdCounterparties = new Set<string>();
    let imported = 0;
    let skipped = 0;
    let total = 0;

    for (const [index, row] of dto.rows.entries()) {
      const line = index + 1;

      // --- the date -----------------------------------------------------------
      const digits = normalizeNumbers(row.date).replace(/\D/g, '');
      const jy = Number(digits.slice(0, 4));
      const jm = Number(digits.slice(4, 6));
      const jd = Number(digits.slice(6, 8));
      if (digits.length !== 8 || jm < 1 || jm > 12 || jd < 1 || jd > 31) {
        problems.push({ row: line, message: 'تاریخ نامعتبر است' });
        continue;
      }
      const date = jalaliToDate(jy, jm, jd);
      const jalali = dateToJalali(date);

      // --- the amount (toman in the sheet, rial here) ---------------------------
      const toman = Number(normalizeNumbers(row.amount).replace(/[^\d]/g, ''));
      if (!toman) {
        problems.push({ row: line, message: 'مبلغ خالی یا نامعتبر است' });
        continue;
      }
      const amount = toman * RIAL_PER_TOMAN;

      // --- the category ---------------------------------------------------------
      const rawCode = normalizeNumbers(row.code).replace(/\D/g, '');
      const affiliate = rawCode in AFFILIATE_CODE_MAP;
      const code = affiliate
        ? AFFILIATE_CODE_MAP[rawCode]
        : PARTNER_CODES.includes(rawCode)
        ? '400'
        : rawCode;
      const category = categories.get(code);
      if (!category) {
        problems.push({
          row: line,
          message: `کد ${row.code} در سرفصل‌ها نیست`,
        });
        continue;
      }
      if (category.direction !== row.kind) {
        problems.push({
          row: line,
          message: `کد ${row.code} با نوع تراکنش نمی‌خواند`,
        });
        continue;
      }

      // --- repeats --------------------------------------------------------------
      const accountName = clean(row.account);
      const counterpartyName = clean(row.counterparty);
      const description = clean(row.description);
      const identity = [
        date,
        amount,
        accountName,
        counterpartyName,
        description,
        rawCode,
        row.kind,
      ].join('|');
      const occurrence = (seen.get(identity) ?? 0) + 1;
      seen.set(identity, occurrence);
      const importKey = createHash('sha1')
        .update(`${identity}|${occurrence}`)
        .digest('hex');
      if (existingKeys.has(importKey)) {
        skipped++;
        continue;
      }

      total += amount;
      imported++;
      if (dryRun) {
        if (accountName && !accounts.has(accountName))
          createdAccounts.add(accountName);
        if (counterpartyName && !counterparties.has(counterpartyName))
          createdCounterparties.add(counterpartyName);
        continue;
      }

      // --- write ----------------------------------------------------------------
      let account = accounts.get(accountName);
      if (!account) {
        account = this.em.create(CashAccountEntity, {
          name: accountName || 'نامشخص',
          type: accountTypeOf(accountName),
          official: !/غیر\s?رسمی/.test(clean(row.official)),
        });
        this.em.persist(account);
        accounts.set(accountName, account);
        createdAccounts.add(accountName);
      }

      let counterparty: CashCounterpartyEntity | undefined;
      if (counterpartyName) {
        counterparty = counterparties.get(counterpartyName);
        if (!counterparty) {
          counterparty = this.em.create(CashCounterpartyEntity, {
            name: counterpartyName,
            kind: PARTNER_CODES.includes(rawCode)
              ? CashCounterpartyKind.PARTNER
              : /بانک/.test(counterpartyName)
              ? CashCounterpartyKind.BANK
              : CashCounterpartyKind.PERSON,
          });
          this.em.persist(counterparty);
          counterparties.set(counterpartyName, counterparty);
          createdCounterparties.add(counterpartyName);
        }
      }

      const month = Number(normalizeNumbers(row.month ?? ''));
      const tx = this.em.create(CashTransactionEntity, {
        kind: row.kind,
        date,
        periodYear: jalali.year,
        periodMonth: month >= 1 && month <= 12 ? month : jalali.month,
        amount,
        account,
        category,
        counterparty,
        description: description || undefined,
        official: !/غیر\s?رسمی/.test(clean(row.official)),
        createdBy: user,
        importKey,
      });
      if (affiliate) {
        affiliateTag ??= this.em.create(CashTagEntity, { name: AFFILIATE_TAG });
        tx.tags.add(affiliateTag);
      }
      this.em.persist(tx);
    }

    if (!dryRun) await this.em.flush();

    return {
      dryRun,
      rows: dto.rows.length,
      imported,
      skipped,
      problems,
      totalRial: total,
      newAccounts: [...createdAccounts],
      newCounterparties: createdCounterparties.size,
    };
  }
}
