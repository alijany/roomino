import {
  CashAccountType,
  CashCounterpartyKind,
  CashFlowClass,
  CashKind,
} from './cashbook.types';

export const KIND_LABELS: Record<CashKind, string> = {
  in: 'دریافت',
  out: 'پرداخت',
  transfer: 'انتقال',
};

export const ACCOUNT_TYPE_LABELS: Record<CashAccountType, string> = {
  current: 'حساب جاری',
  savings: 'سپرده / پس‌انداز',
  fund: 'صندوق',
  petty: 'تنخواه',
  gateway: 'درگاه / کیف پول',
  terminal: 'کارت‌خوان',
};

export const FLOW_CLASS_LABELS: Record<CashFlowClass, string> = {
  operating: 'عملیاتی',
  investing: 'سرمایه‌گذاری',
  financing: 'تأمین مالی',
};

export const COUNTERPARTY_KIND_LABELS: Record<CashCounterpartyKind, string> = {
  person: 'شخص',
  company: 'شرکت',
  bank: 'بانک',
  partner: 'شریک',
  employee: 'کارمند',
};

export const MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];
