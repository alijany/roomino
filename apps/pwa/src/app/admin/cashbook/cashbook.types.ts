export type CashKind = 'in' | 'out' | 'transfer';
export type CashAccountType = 'current' | 'savings' | 'fund' | 'petty' | 'gateway' | 'terminal';
export type CashFlowClass = 'operating' | 'investing' | 'financing';
export type CashCounterpartyKind = 'person' | 'company' | 'bank' | 'partner' | 'employee';

export interface CashAccount {
  id: number;
  name: string;
  type: CashAccountType;
  bankName?: string | null;
  accountNumber?: string | null;
  tasminoCode?: string | null;
  openingBalance: number | string;
  notes?: string | null;
  official: boolean;
  active: boolean;
}

export interface CashCategory {
  id: number;
  code: string;
  name: string;
  groupName: string;
  direction: 'in' | 'out';
  flowClass: CashFlowClass;
  sortOrder: number;
  active: boolean;
}

export interface CashCounterparty {
  id: number;
  name: string;
  kind: CashCounterpartyKind;
  bankName?: string | null;
  accountHolder?: string | null;
  insuranceWorkshopCode?: string | null;
  accountNumber?: string | null;
  phone?: string | null;
  nationalId?: string | null;
  notes?: string | null;
  official: boolean;
  active: boolean;
}

export interface CashTag {
  id: number;
  name: string;
  active: boolean;
}

export interface CashMeta {
  accounts: CashAccount[];
  categories: CashCategory[];
  counterparties: CashCounterparty[];
  tags: CashTag[];
  canSeeUnofficial: boolean;
}

/** A finance check of a transaction: matched, or flagged as not. */
export interface CashReview {
  status: 'checked' | 'mismatch';
  by: string | null;
  at: string | null;
}

export interface CashTransaction {
  id: number;
  kind: CashKind;
  date: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  account: { id: number; name: string };
  toAccount: { id: number; name: string } | null;
  category: { id: number; code: string; name: string; groupName: string } | null;
  counterparty: { id: number; name: string } | null;
  /** A one-off name, not in the counterparties. */
  payeeName?: string | null;
  accountNumber?: string | null;
  nationalId?: string | null;
  description: string | null;
  reference: string | null;
  official: boolean;
  fromTasmino?: boolean;
  review?: CashReview | null;
  tags: Array<{ id: number; name: string }>;
  /** Who recorded it. */
  createdBy?: { id: number; name: string | null } | null;
  voided: boolean;
  voidReason: string | null;
  paymentRequest?: { id: number; title: string } | null;
}

export interface CashTransactionList {
  items: CashTransaction[];
  meta: { total: number; page: number; limit: number };
  summary: { in: number; out: number };
}

export interface CashTransactionFilters {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  kind?: CashKind;
  accountIds?: number[];
  counterpartyId?: number;
  categoryIds?: number[];
  tagId?: number;
  text?: string;
  official?: boolean;
  includeVoided?: boolean;
  voidedOnly?: boolean;
}

export interface CreateCashTransactionDto {
  kind: CashKind;
  date: string;
  amount: number;
  accountId: number;
  toAccountId?: number;
  categoryId?: number;
  counterpartyId?: number;
  counterpartyName?: string;
  saveCounterparty?: boolean;
  periodYear?: number;
  periodMonth?: number;
  description?: string;
  reference?: string;
  official?: boolean;
  tagIds?: number[];
}

export interface CashBalance {
  id: number;
  name: string;
  type: CashAccountType;
  bankName: string | null;
  active: boolean;
  official: boolean;
  openingBalance: number;
  balance: number;
  last: { date: string; bankBalance: number; difference: number } | null;
}

export interface ReportRow {
  categoryId: number;
  code: string;
  name: string;
  groupName: string;
  months: number[];
  total: number;
}

export interface ReportSection {
  flowClass: CashFlowClass;
  label: string;
  inflows: ReportRow[];
  outflows: ReportRow[];
  inTotal: number[];
  outTotal: number[];
  net: number[];
}

export interface MonthlyReport {
  year: number;
  sections: ReportSection[];
  inTotal: number[];
  outTotal: number[];
  net: number[];
  openingCash: number;
  closing: number[];
}

export interface ImportRow {
  kind: 'in' | 'out';
  date: string;
  amount: string;
  description?: string;
  counterparty?: string;
  official?: string;
  account: string;
  month?: string;
  code: string;
}

export interface ImportResult {
  dryRun: boolean;
  rows: number;
  imported: number;
  skipped: number;
  problems: Array<{ row: number; message: string }>;
  totalRial: number;
  newAccounts: string[];
  newCounterparties: number;
}

// --- account monitoring ------------------------------------------------------

export interface CashReconciliation {
  id: number;
  bankBalance: number;
  difference: number;
  note: string | null;
}

export interface CashDailyRow {
  date: string;
  in: number;
  out: number;
  transferIn: number;
  transferOut: number;
  count: number;
  closing: number;
  reconciliation: CashReconciliation | null;
}

export interface CashDaily {
  account: {
    id: number;
    name: string;
    type: CashAccountType;
    bankName: string | null;
    accountNumber: string | null;
    official: boolean;
    active: boolean;
    openingBalance: number;
  };
  opening: number;
  closing: number;
  days: CashDailyRow[];
  last: { id: number; date: string; bankBalance: number; bookBalance: number; difference: number } | null;
}

// --- Tasmino import ------------------------------------------------------------

export interface TasminoBatch {
  account: string;
  reference: string;
  /** The day it is booked on: the earliest payment's date. */
  date: string;
  kind: 'withdraw' | 'deposit';
  official: boolean;
  count: number;
  totalRial: number;
  status: 'new' | 'extended';
}

export interface TasminoImportResult {
  dryRun: boolean;
  rows: number;
  imported: number;
  skipped: number;
  problems: Array<{ row: number; message: string }>;
  totalRial: number;
  batches: TasminoBatch[];
}

export interface CashTransactionLine {
  id: number;
  sourceId: string;
  payee: string | null;
  amount: number;
  note: string | null;
  operator: string | null;
  createdAt: string | null;
  review?: CashReview | null;
}

export interface CashAttachment {
  id: number;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** A signed link that stops working after a few minutes. */
  url: string | null;
}
