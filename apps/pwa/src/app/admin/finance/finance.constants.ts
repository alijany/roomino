import { BillingCalendar, Currency, RecurrenceCycle } from './finance.types';

export const CURRENCY_LABELS: Record<Currency, string> = {
  [Currency.IRR]: 'تومان',
  [Currency.USD]: 'دلار آمریکا',
  [Currency.EUR]: 'یورو',
  [Currency.AED]: 'درهم امارات',
  [Currency.TRY]: 'لیر ترکیه',
};

export const RECURRENCE_CYCLE_LABELS: Record<RecurrenceCycle, string> = {
  [RecurrenceCycle.MONTHLY]: 'ماهانه',
  [RecurrenceCycle.QUARTERLY]: 'سه‌ماهه',
  [RecurrenceCycle.YEARLY]: 'سالانه',
  [RecurrenceCycle.CUSTOM_DAYS]: 'دوره دلخواه',
};

export const BILLING_CALENDAR_LABELS: Record<BillingCalendar, string> = {
  [BillingCalendar.GREGORIAN]: 'میلادی',
  [BillingCalendar.JALALI]: 'شمسی',
};
