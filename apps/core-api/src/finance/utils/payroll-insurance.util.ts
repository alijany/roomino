import * as ExcelJS from 'exceljs';

/** One insured person's social insurance for a month. Money is rial. */
export interface InsuranceRow {
  no: number;
  lineId: number;
  name: string | null;
  personnelCode: string | null;
  nationalId: string | null;
  insuranceNumber: string | null;
  insuranceType: 'worker' | 'board';
  days: number;
  workerShare: number;
  /** Includes the unemployment insurance. */
  employerShare: number;
  /** The agreed salary is a take-home one, so the company bears the worker's share. */
  workerCovered: boolean;
  /** Covered, but the share on this month's variable items came off the take-home. */
  variableOnWorker: boolean;
  /** Worker's and employer's shares together: what goes to social security. */
  total: number;
  /** What the company bears: the employer's share, and the worker's when covered. */
  companyCost: number;
  status: 'draft' | 'final';
  /** The day it was marked paid; null until then. */
  paidOn: string | null;
}

/** The figures the social-insurance office prints above its list. Money is rial, rates are percents. */
export interface InsuranceSummary {
  days: number;
  dailyWage: number;
  /** Base wage and seniority, as far as they are insured. */
  monthlyWage: number;
  /** The rest of what insurance is counted on. */
  insurableBenefits: number;
  insurableTotal: number;
  /** Insured and uninsured together. */
  grossTotal: number;
  employerRate: number;
  unemploymentRate: number;
  workerRate: number;
  employerOnly: number;
  unemployment: number;
}

const jalaliDay = (civil: string) =>
  new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(`${civil}T12:00:00Z`));

/** The insurance list as a right-to-left workbook, one row per person, with totals. */
export async function insuranceWorkbook(
  period: number,
  rows: InsuranceRow[],
): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(`لیست بیمه ${period}`, {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = [
    { header: 'ردیف', key: 'no', width: 7 },
    { header: 'نام و نام خانوادگی', key: 'name', width: 26 },
    { header: 'کد پرسنلی', key: 'code', width: 12 },
    { header: 'کد ملی', key: 'nationalId', width: 14 },
    { header: 'شماره بیمه', key: 'insuranceNumber', width: 16 },
    { header: 'نوع بیمه', key: 'type', width: 12 },
    { header: 'روز کارکرد', key: 'days', width: 11 },
    { header: 'سهم کارگر (ریال)', key: 'worker', width: 18 },
    { header: 'سهم کارفرما (ریال)', key: 'employer', width: 18 },
    { header: 'جمع حق بیمه (ریال)', key: 'total', width: 20 },
    { header: 'سهم کارگر بر عهده', key: 'covered', width: 26 },
    { header: 'هزینه‌ی تسمینو (ریال)', key: 'cost', width: 22 },
    { header: 'وضعیت تسویه', key: 'paid', width: 16 },
    { header: 'تاریخ تسویه', key: 'paidOn', width: 14 },
    { header: 'وضعیت ردیف', key: 'status', width: 12 },
  ];
  rows.forEach((r) =>
    sheet.addRow({
      no: r.no,
      name: r.name ?? '',
      code: r.personnelCode ?? '',
      nationalId: r.nationalId ?? '',
      insuranceNumber: r.insuranceNumber ?? '',
      type: r.insuranceType === 'board' ? 'هیئت‌مدیره' : 'کارگر',
      days: r.days,
      worker: r.workerShare,
      employer: r.employerShare,
      total: r.total,
      covered: !r.workerCovered
        ? 'کارمند'
        : r.variableOnWorker
        ? 'تسمینو (جز مزایای متغیر)'
        : 'تسمینو',
      cost: r.companyCost,
      paid: r.paidOn ? 'تسویه‌شده' : 'تسویه‌نشده',
      paidOn: r.paidOn ? jalaliDay(r.paidOn) : '',
      status: r.status === 'final' ? 'قطعی' : 'پیش‌نویس',
    }),
  );
  const sum = (pick: (r: InsuranceRow) => number) =>
    rows.reduce((total, r) => total + pick(r), 0);
  sheet.addRow({
    name: 'جمع',
    worker: sum((r) => r.workerShare),
    employer: sum((r) => r.employerShare),
    total: sum((r) => r.total),
    cost: sum((r) => r.companyCost),
  });

  const head = sheet.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' },
  };
  head.alignment = { horizontal: 'center', vertical: 'middle' };
  ['worker', 'employer', 'total', 'cost'].forEach(
    (key) => (sheet.getColumn(key).numFmt = '#,##0'),
  );
  // Text, so a long number is never turned into 1E+24 or loses its zeros.
  ['code', 'nationalId', 'insuranceNumber'].forEach(
    (key) => (sheet.getColumn(key).numFmt = '@'),
  );
  sheet.getRow(sheet.rowCount).font = { bold: true };

  return Buffer.from(await book.xlsx.writeBuffer());
}
