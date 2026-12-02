import { EntityManager } from '@mikro-orm/postgresql';
import { BadRequestException, Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  dateToJalali,
  jalaliToDate,
} from '../../attendance/utils/attendance-time.util';
import { normalizeNumbers } from '../../libs/utils/pipe.normalizeNumbers';
import { UserEntity } from '../../user/user.entity';
import { CashKind } from '../cashbook.constants';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashCategoryEntity } from '../entities/cash-category.entity';
import { CashTransactionLineEntity } from '../entities/cash-transaction-line.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

const RIAL_PER_TOMAN = 10;
/** Category codes: publisher settlements, and «other operating costs» for the rest. */
const SETTLEMENT_CODE = '260';
const OTHER_COST_CODE = '234';

const clean = (value: unknown) =>
  normalizeNumbers(String(value ?? ''))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();

/** Header names in the panel's export, matched with spaces removed. */
const HEADERS = {
  id: 'شناسه',
  amount: 'مبلغ',
  official: 'نوعحساب',
  type: 'نوعپرداخت',
  payee: 'نامصاحبحساب',
  reference: 'شمارهمرجع',
  source: 'منبع',
  note: 'توضیحات',
  createdAt: 'تاریخایجاد',
  operator: 'ایجادکننده',
} as const;

interface Line {
  row: number;
  id: string;
  rial: number;
  official: boolean;
  deposit: boolean;
  payee: string;
  reference: string;
  code: string;
  note: string;
  createdAt: string;
  operator: string;
  date: string;
}

/**
 * Brings the Tasmino panel's payments export in. Payments that share a bank
 * order (same source account and reference) become one transaction, the way
 * the bank shows them; each payment stays on it as a line. Safe to repeat: a
 * payment already imported is recognised by its panel id and skipped.
 */
@Injectable()
export class CashbookTasminoService {
  constructor(private readonly em: EntityManager) {}

  async run(
    file: Express.Multer.File | undefined,
    dryRun: boolean,
    user: UserEntity,
    canSeeUnofficial: boolean,
  ) {
    if (!file?.buffer?.length)
      throw new BadRequestException('فایل را انتخاب کنید');
    const problems: Array<{ row: number; message: string }> = [];
    const lines = await this.read(file.buffer, problems);

    const accounts = new Map(
      (
        await this.em.find(CashAccountEntity, { tasminoCode: { $ne: null } })
      ).map((a) => [a.tasminoCode as string, a]),
    );
    const categories = new Map(
      (
        await this.em.find(CashCategoryEntity, {
          code: { $in: [SETTLEMENT_CODE, OTHER_COST_CODE] },
        })
      ).map((c) => [c.code, c]),
    );
    if (!categories.get(SETTLEMENT_CODE) || !categories.get(OTHER_COST_CODE)) {
      throw new BadRequestException('سرفصل تسویه با ناشرین تعریف نشده است');
    }

    const knownIds = new Set(
      (
        await this.em.find(
          CashTransactionLineEntity,
          { sourceId: { $in: lines.map((l) => `tasmino:${l.id}`) } },
          { fields: ['sourceId'] },
        )
      ).map((l) => l.sourceId),
    );

    // One group per bank order: source account + reference + official + kind.
    const groups = new Map<string, Line[]>();
    let skipped = 0;
    for (const line of lines) {
      const account = accounts.get(line.code);
      if (!account) {
        problems.push({
          row: line.row,
          message: `حسابی با کد ${line.code || '—'} تعریف نشده است`,
        });
        continue;
      }
      if ((!account.official || !line.official) && !canSeeUnofficial) {
        problems.push({
          row: line.row,
          message: 'ثبت ردیف غیررسمی برای شما مجاز نیست',
        });
        continue;
      }
      if (knownIds.has(`tasmino:${line.id}`)) {
        skipped++;
        continue;
      }
      const key = `tasmino:${line.code}:${line.reference}:${
        line.official ? 1 : 0
      }:${line.deposit ? 'd' : 'w'}`;
      groups.set(key, [...(groups.get(key) ?? []), line]);
    }

    const batches: Array<Record<string, unknown>> = [];
    let imported = 0;
    let totalRial = 0;

    for (const [key, items] of groups) {
      const head = items[0];
      const account = accounts.get(head.code) as CashAccountEntity;
      const sum = items.reduce((s, l) => s + l.rial, 0);
      const existing = await this.em.findOne(CashTransactionEntity, {
        importKey: key,
      });

      if (existing?.voided) {
        problems.push({
          row: head.row,
          message: `دستهٔ ${head.reference} قبلاً باطل شده است`,
        });
        continue;
      }

      imported += items.length;
      totalRial += sum;
      batches.push({
        account: account.name,
        reference: head.reference,
        // A batch that already exists keeps the date it was first booked on.
        date: existing?.date ?? items.map((l) => l.date).sort()[0],
        kind: head.deposit ? 'deposit' : 'withdraw',
        official: head.official,
        count: items.length,
        totalRial: sum,
        status: existing ? 'extended' : 'new',
      });
      if (dryRun) continue;

      const previous = existing
        ? await this.em.count(CashTransactionLineEntity, {
            transaction: existing,
          })
        : 0;
      const count = previous + items.length;
      const description = this.describe(head, count);
      let tx = existing;
      if (tx) {
        tx.amount = Number(tx.amount) + sum;
        tx.description = description;
      } else {
        const date = items.map((l) => l.date).sort()[0];
        const jalali = dateToJalali(date);
        tx = this.em.create(CashTransactionEntity, {
          kind: CashKind.OUT,
          date,
          periodYear: jalali.year,
          periodMonth: jalali.month,
          amount: sum,
          account,
          category: categories.get(
            head.deposit ? OTHER_COST_CODE : SETTLEMENT_CODE,
          ),
          description,
          reference: head.reference,
          official: head.official,
          createdBy: user,
          importKey: key,
        });
        this.em.persist(tx);
      }
      for (const l of items) {
        this.em.persist(
          this.em.create(CashTransactionLineEntity, {
            transaction: tx,
            sourceId: `tasmino:${l.id}`,
            payee: l.payee || undefined,
            amount: l.rial,
            note: l.note || undefined,
            operator: l.operator || undefined,
            sourceCreatedAt: l.createdAt || undefined,
          }),
        );
      }
    }

    if (!dryRun) await this.em.flush();

    return {
      dryRun,
      rows: lines.length,
      imported,
      skipped,
      problems,
      totalRial,
      batches,
    };
  }

  private describe(head: Line, count: number) {
    if (head.deposit) {
      return count > 1
        ? `${count.toLocaleString('fa-IR')} پرداخت متفرقه`
        : [head.note, head.payee].filter(Boolean).join(' — ');
    }
    return count > 1
      ? `تسویه ناشرین (${count.toLocaleString('fa-IR')} پرداخت)`
      : [head.note || 'تسویه ناشر', head.payee].filter(Boolean).join(' — ');
  }

  private async read(
    buffer: Buffer,
    problems: Array<{ row: number; message: string }>,
  ) {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer as never);
    } catch {
      throw new BadRequestException('فایل اکسل خوانده نشد');
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new BadRequestException('فایل خالی است');

    const header = (sheet.getRow(1).values as unknown[])
      .slice(1)
      .map((v) => clean(v).replace(/[\s()]/g, ''));
    const at = (name: string) => header.findIndex((h) => h.includes(name));
    const col = Object.fromEntries(
      Object.entries(HEADERS).map(([k, v]) => [k, at(v)]),
    ) as Record<keyof typeof HEADERS, number>;
    const missing = (
      ['id', 'amount', 'type', 'reference', 'source', 'createdAt'] as const
    ).filter((k) => col[k] < 0);
    if (missing.length) {
      throw new BadRequestException('این فایل خروجی پرداخت‌های تسمینو نیست');
    }

    const lines: Line[] = [];
    for (let r = 2; r <= sheet.rowCount; r++) {
      const values = (sheet.getRow(r).values as unknown[]).slice(1);
      if (!values.some((v) => v !== null && v !== undefined && v !== ''))
        continue;
      const cell = (k: keyof typeof HEADERS) =>
        col[k] >= 0 ? values[col[k]] : undefined;

      const id = clean(cell('id'));
      const rial =
        Number(clean(cell('amount')).replace(/[^\d]/g, '')) * RIAL_PER_TOMAN;
      const stamp = clean(cell('createdAt'));
      const digits = stamp.slice(0, 10).replace(/\D/g, '');
      if (!id || !rial) {
        problems.push({ row: r, message: 'شناسه یا مبلغ نامعتبر است' });
        continue;
      }
      const jy = Number(digits.slice(0, 4));
      const jm = Number(digits.slice(4, 6));
      const jd = Number(digits.slice(6, 8));
      if (digits.length !== 8 || jm < 1 || jm > 12 || jd < 1 || jd > 31) {
        problems.push({ row: r, message: 'تاریخ نامعتبر است' });
        continue;
      }
      lines.push({
        row: r,
        id,
        rial,
        official: !/غیر\s?رسمی/.test(clean(cell('official'))),
        deposit: /deposit/i.test(clean(cell('type'))),
        payee: clean(cell('payee')),
        reference: clean(cell('reference')),
        code: clean(cell('source')),
        note: clean(cell('note')),
        createdAt: stamp,
        operator: clean(cell('operator')),
        date: jalaliToDate(jy, jm, jd),
      });
    }
    return lines;
  }
}
