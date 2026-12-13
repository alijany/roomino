import * as ExcelJS from 'exceljs';
import { formatJalaliDate } from '../../attendance/utils/attendance-time.util';

export interface MovementRow {
  date: string;
  /** Which way it moved for the account the file is about. */
  side: 'in' | 'out';
  kind: string;
  title: string;
  who: string;
  description: string;
  reference: string;
  /** Rial. */
  amount: number;
  official: boolean;
  review: string;
  reviewedBy: string;
}

export interface MovementLineRow {
  date: string;
  side: 'in' | 'out';
  title: string;
  payee: string;
  note: string;
  amount: number;
  review: string;
  reviewedBy: string;
}

const HEAD = {
  font: { bold: true, color: { argb: 'FFFFFFFF' } },
  fill: {
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb: 'FF1E293B' },
  },
  alignment: { horizontal: 'center' as const, vertical: 'middle' as const },
};

const SIDE_COLOR = { in: 'FF059669', out: 'FFE11D48' };
const REVIEW_CHOICES = ['مطابقت دارد', 'مغایرت دارد'];

/** A pick-list on the review cell, so a sheet can be ticked off by hand. */
function reviewChoice(cell: ExcelJS.Cell) {
  cell.dataValidation = {
    type: 'list',
    allowBlank: true,
    formulae: [`"${REVIEW_CHOICES.join(',')}"`],
  };
}

/** Rial in the books, toman in the file — what people read on screen. */
const toman = (rial: number) => rial / 10;

function style(sheet: ExcelJS.Worksheet) {
  const head = sheet.getRow(1);
  head.font = HEAD.font;
  head.fill = HEAD.fill;
  head.alignment = HEAD.alignment;
  sheet.autoFilter = { from: 'A1', to: { row: 1, column: sheet.columnCount } };
}

/**
 * The money that came into and went out of one account, as a right-to-left
 * workbook. A second sheet lists the payments inside batch rows.
 */
export async function movementsWorkbook(
  account: string,
  rows: MovementRow[],
  lines: MovementLineRow[],
): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('تراکنش‌ها', {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = [
    { header: 'ردیف', key: 'no', width: 7 },
    { header: 'مبلغ (تومان)', key: 'amount', width: 18 },
    { header: 'تاریخ', key: 'date', width: 12 },
    { header: 'جهت', key: 'side', width: 9 },
    { header: 'نوع', key: 'kind', width: 12 },
    { header: 'عنوان', key: 'title', width: 28 },
    { header: 'طرف حساب', key: 'who', width: 24 },
    { header: 'توضیح', key: 'description', width: 40 },
    { header: 'شماره پیگیری', key: 'reference', width: 18 },
    { header: 'رسمی', key: 'official', width: 10 },
    { header: 'بررسی', key: 'review', width: 14 },
    { header: 'بررسی‌کننده', key: 'reviewedBy', width: 16 },
  ];

  rows.forEach((r, i) => {
    const row = sheet.addRow({
      no: i + 1,
      date: formatJalaliDate(r.date),
      side: r.side === 'in' ? 'ورودی' : 'خروجی',
      kind: r.kind,
      title: r.title,
      who: r.who,
      description: r.description,
      reference: r.reference,
      amount: toman(r.amount),
      official: r.official ? 'رسمی' : 'غیررسمی',
      review: r.review,
      reviewedBy: r.reviewedBy,
    });
    row.getCell('amount').font = {
      bold: true,
      color: { argb: SIDE_COLOR[r.side] },
    };
    reviewChoice(row.getCell('review'));
  });
  style(sheet);
  sheet.getColumn('amount').numFmt = '#,##0';
  sheet.getColumn('reference').numFmt = '@';

  const sum = (side: 'in' | 'out') =>
    rows.filter((r) => r.side === side).reduce((s, r) => s + r.amount, 0);
  sheet.addRow({});
  for (const [label, side] of [
    ['جمع ورودی', 'in'],
    ['جمع خروجی', 'out'],
  ] as const) {
    const row = sheet.addRow({
      title: `${label} · ${account}`,
      amount: toman(sum(side)),
    });
    row.font = { bold: true };
  }

  if (lines.length) {
    const sub = book.addWorksheet('پرداخت‌های ردیف‌های تجمعی', {
      views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
    });
    sub.columns = [
      { header: 'ردیف', key: 'no', width: 7 },
      { header: 'مبلغ (تومان)', key: 'amount', width: 18 },
      { header: 'تاریخ', key: 'date', width: 12 },
      { header: 'ردیف تجمعی', key: 'title', width: 28 },
      { header: 'دریافت‌کننده', key: 'payee', width: 28 },
      { header: 'توضیح', key: 'note', width: 40 },
      { header: 'بررسی', key: 'review', width: 14 },
      { header: 'بررسی‌کننده', key: 'reviewedBy', width: 16 },
    ];
    lines.forEach((l, i) => {
      const row = sub.addRow({
        no: i + 1,
        date: formatJalaliDate(l.date),
        title: l.title,
        payee: l.payee,
        note: l.note,
        amount: toman(l.amount),
        review: l.review,
        reviewedBy: l.reviewedBy,
      });
      row.getCell('amount').font = {
        bold: true,
        color: { argb: SIDE_COLOR[l.side] },
      };
      reviewChoice(row.getCell('review'));
    });
    style(sub);
    sub.getColumn('amount').numFmt = '#,##0';
  }

  return Buffer.from(await book.xlsx.writeBuffer());
}
