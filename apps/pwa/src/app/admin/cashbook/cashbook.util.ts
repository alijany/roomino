import { TEHRAN_TZ } from '@/ui/molecules/date-picker-field';
import { TZDate } from '@date-fns/tz';
import { format as formatGregorian } from 'date-fns';
import { format as formatJalali } from 'date-fns-jalali';

/** `Date` from the picker → the `YYYY-MM-DD` Tehran civil date the API takes. */
export const toApiDate = (date: Date) =>
  formatGregorian(new TZDate(date, TEHRAN_TZ), 'yyyy-MM-dd');

/** `YYYY-MM-DD` → a `Date` that stays on the same day in every timezone. */
export const fromApiDate = (value: string) => new Date(`${value}T12:00:00`);

export const jalaliDate = (value?: string | null) =>
  value ? formatJalali(fromApiDate(value), 'yyyy/MM/dd') : '—';

export const currentJalaliYear = () =>
  Number(formatJalali(new Date(), 'yyyy'));

export const currentJalaliMonth = () => Number(formatJalali(new Date(), 'M'));
