import { TEHRAN_TZ } from '@/ui/molecules/date-picker-field';
import { TZDate } from '@date-fns/tz';
import { format as formatGregorian } from 'date-fns';
import { format as formatJalali } from 'date-fns-jalali';

/** `Date` from the picker → the `YYYY-MM-DD` Tehran civil date the API takes. */
export const toApiDate = (date: Date) => formatGregorian(new TZDate(date, TEHRAN_TZ), 'yyyy-MM-dd');

/** `YYYY-MM-DD` → a `Date` that stays on the same day in every timezone. */
export const fromApiDate = (value: string) => new Date(`${value}T12:00:00`);

export const jalaliDate = (value?: string | null) => (value ? formatJalali(fromApiDate(value), 'yyyy/MM/dd') : '—');

export const currentJalaliYear = () => Number(formatJalali(new Date(), 'yyyy'));

export const currentJalaliMonth = () => Number(formatJalali(new Date(), 'M'));

/** Names compared the way the server does. */
export const sameName = (a: string, b: string) => {
  const clean = (v: string) =>
    v
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  return clean(a) === clean(b);
};

/** An account, شبا or card number without what only formats it. */
export const plainNumber = (value?: string | null) =>
  (value ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^0-9a-z]/gi, '')
    .replace(/^ir/i, '');
