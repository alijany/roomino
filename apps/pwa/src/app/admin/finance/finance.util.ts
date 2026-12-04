import { formatForeign, formatMoney } from '@/libs/format/format.util';
import { format } from 'date-fns-jalali';
import { Currency, PaymentRequest } from './finance.types';

/** Jalali date for display. API dates stay ISO/Gregorian. */
export function formatJalali(value?: string | Date | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return format(date, 'yyyy/MM/dd');
}

/** Toman for rial requests, the foreign figure for the rest. */
export function formatRequestAmount(request: Pick<PaymentRequest, 'amountMinor' | 'currency'>): string {
  // Raised from a picture alone: not known until it is paid.
  if (!Number(request.amountMinor)) return '—';

  return request.currency === Currency.IRR
    ? formatMoney(request.amountMinor)
    : formatForeign(request.amountMinor, request.currency);
}

/** "۳ روز مانده" / "۲ روز گذشته" — the phrasing a reader can act on. */
export function describeDueDate(dueDate: string): string {
  const due = new Date(dueDate);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);

  if (days < 0) return `${Math.abs(days).toLocaleString('fa-IR')} روز گذشته`;
  if (days === 0) return 'امروز';
  if (days === 1) return 'فردا';
  return `${days.toLocaleString('fa-IR')} روز مانده`;
}
