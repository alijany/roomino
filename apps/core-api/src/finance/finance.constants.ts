/** A payable is ready to pay until the payment that finishes it is recorded. */
export enum PaymentRequestStatus {
  APPROVED = 'approved',
  PAID = 'paid',
  /** Removed from the list, kept on record. */
  CANCELLED = 'cancelled',
}

/**
 * Supported currencies. Amounts are always stored as integers in the currency's
 * minor unit — rial for IRR, cent for the rest.
 */
export enum Currency {
  IRR = 'IRR',
  USD = 'USD',
  EUR = 'EUR',
  AED = 'AED',
  TRY = 'TRY',
}

export enum RecurrenceCycle {
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  YEARLY = 'yearly',
  CUSTOM_DAYS = 'custom_days',
}

/** SaaS bills on Gregorian months; rent and local services on Jalali ones. */
export enum BillingCalendar {
  GREGORIAN = 'gregorian',
  JALALI = 'jalali',
}

/** Rial per Toman. Storage is rial; display is Toman. */
export const RIAL_PER_TOMAN = 10;

/** Every scheduled finance job runs on Iran civil time. */
export const TEHRAN_TZ = 'Asia/Tehran';

/** S3 folder for request attachments. */
export const FINANCE_ATTACHMENT_FOLDER = 'finance-attachments';

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
];

/**
 * Why a person's salary changed. Never chosen by hand: the first entry is a
 * start, a later one is a raise or a decrease according to how it compares
 * with the one before it.
 */
export enum SalaryChangeType {
  START = 'start',
  RAISE = 'raise',
  DECREASE = 'decrease',
}

export const SalaryChangeTypeLabels: Record<SalaryChangeType, string> = {
  [SalaryChangeType.START]: 'شروع همکاری',
  [SalaryChangeType.RAISE]: 'افزایش دوره‌ای',
  [SalaryChangeType.DECREASE]: 'کاهش حقوق',
};

/** A proposed change is a draft for a meeting: it counts for nothing until it is confirmed. */
export enum SalaryChangeStatus {
  PROPOSED = 'proposed',
  CONFIRMED = 'confirmed',
}

/** A payroll line is a draft (recomputed freely) until its month is finalised. */
export enum PayrollLineStatus {
  DRAFT = 'draft',
  FINAL = 'final',
}
