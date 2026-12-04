import { UserSummary } from '@/components/auth/auth.constants.roles';

/**
 * Money on the wire is always an integer in the currency's minor unit.
 * IRR's minor unit is the rial; USD/EUR are cents. Display converts to Toman —
 * see `formatMoney` in `@/libs/format/format.util`.
 */

export enum PaymentRequestStatus {
  APPROVED = 'approved',
  PAID = 'paid',
  CANCELLED = 'cancelled',
}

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

export enum BillingCalendar {
  GREGORIAN = 'gregorian',
  JALALI = 'jalali',
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pageCount: number;
}

export interface PaymentRequest {
  id: number;
  title: string;
  description?: string;
  link?: string;
  amountMinor: number;
  currency: Currency;
  accountName?: string;
  accountNumber?: string;
  official: boolean;
  status: PaymentRequestStatus;
  paidAt?: string;
  created_at: string;
  requester?: UserSummary;
  recurring?: { id: number; title: string; dueDate?: string };
  files: { id: number; url: string; mimeType: string }[];
  /** Ledger entries paid against it; amounts in rial. */
  transactions: {
    id: number;
    date: string;
    amount: number;
    account: string | null;
    category: string | null;
    counterparty: string | null;
    reference: string | null;
    /** Sent only to the requester, as proof of payment. */
    accountNumber?: string | null;
    nationalId?: string | null;
    description?: string | null;
    files?: { id: number; url: string | null; mimeType: string }[];
    createdBy?: string | null;
  }[];
}

export interface PaymentRequestDto {
  title?: string;
  description?: string;
  amountMinor?: number;
  currency?: Currency;
  link?: string;
  accountName?: string;
  accountNumber?: string;
  official?: boolean;
  /** Files about to be uploaded to a new request. */
  fileCount?: number;
}

export interface RequestFilterDto {
  page?: number;
  limit?: number;
  status?: PaymentRequestStatus[];
  text?: string;
  createdFrom?: string;
  createdTo?: string;
  requesterId?: number;
}

export interface RecurringExpense {
  id: number;
  title: string;
  amountMinor: number;
  currency: Currency;
  amountRial?: number;
  cycle: RecurrenceCycle;
  cycleDays?: number;
  calendar: BillingCalendar;
  startDate?: string;
  nextDueDate: string;
  endDate?: string;
  reminderDays: number[];
  leadDays: number;
  /** Within its lead time, or past due: waiting to be paid. */
  due: boolean;
  /** Its unpaid request, if one is in the queue. */
  pending?: { id: number; coversCycle: boolean; dueDate: string; partlyPaid: boolean };
  owner?: UserSummary;
  description?: string;
  active: boolean;
}

export interface RecurringPayment {
  id: number;
  status: PaymentRequestStatus;
  /** Missing for a payment of its own, outside the cycles. */
  dueDate?: string;
  /** Rial. */
  paid: number;
  paidOn?: string;
  accounts: string[];
}

export interface RecurringFilterDto {
  dueFrom?: string;
  dueTo?: string;
  page?: number;
  limit?: number;
  text?: string;
  state?: 'active' | 'inactive' | 'all';
  payment?: 'due' | 'queued';
  cycle?: RecurrenceCycle;
  ownerId?: number;
}

export interface CreateRecurringDto {
  title: string;
  amountMinor: number;
  currency: Currency;
  cycle: RecurrenceCycle;
  cycleDays?: number;
  calendar?: BillingCalendar;
  startDate?: string;
  nextDueDate: string;
  endDate?: string;
  reminderDays?: number[];
  leadDays?: number;
  ownerId?: number;
  description?: string;
  active?: boolean;
}
