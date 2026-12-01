/** What a transaction does to the company's money. */
export enum CashKind {
  /** Money in — an income or a receipt. */
  IN = 'in',
  /** Money out — an expense or a payment. */
  OUT = 'out',
  /** Between two of the company's own accounts: neither income nor expense. */
  TRANSFER = 'transfer',
}

export const CashKindLabels: Record<CashKind, string> = {
  [CashKind.IN]: 'دریافت',
  [CashKind.OUT]: 'پرداخت',
  [CashKind.TRANSFER]: 'انتقال بین حساب‌ها',
};

export enum CashAccountType {
  CURRENT = 'current',
  SAVINGS = 'savings',
  FUND = 'fund',
  PETTY = 'petty',
  /** A payment gateway or wallet: holds money until it is settled to a bank. */
  GATEWAY = 'gateway',
  /** A card reader that settles into a bank account. */
  TERMINAL = 'terminal',
}

export const CashAccountTypeLabels: Record<CashAccountType, string> = {
  [CashAccountType.CURRENT]: 'حساب جاری',
  [CashAccountType.SAVINGS]: 'سپرده / پس‌انداز',
  [CashAccountType.FUND]: 'صندوق',
  [CashAccountType.PETTY]: 'تنخواه',
  [CashAccountType.GATEWAY]: 'درگاه / کیف پول',
  [CashAccountType.TERMINAL]: 'کارت‌خوان',
};

/**
 * The three sections of a cash-flow statement. Every category belongs to one,
 * which keeps salaries and rent apart from loans and partner withdrawals.
 */
export enum CashFlowClass {
  OPERATING = 'operating',
  INVESTING = 'investing',
  FINANCING = 'financing',
}

export const CashFlowClassLabels: Record<CashFlowClass, string> = {
  [CashFlowClass.OPERATING]: 'عملیاتی',
  [CashFlowClass.INVESTING]: 'سرمایه‌گذاری',
  [CashFlowClass.FINANCING]: 'تأمین مالی',
};

export enum CashCounterpartyKind {
  PERSON = 'person',
  COMPANY = 'company',
  BANK = 'bank',
  PARTNER = 'partner',
  EMPLOYEE = 'employee',
}

export const CashCounterpartyKindLabels: Record<CashCounterpartyKind, string> =
  {
    [CashCounterpartyKind.PERSON]: 'شخص',
    [CashCounterpartyKind.COMPANY]: 'شرکت',
    [CashCounterpartyKind.BANK]: 'بانک',
    [CashCounterpartyKind.PARTNER]: 'شریک',
    [CashCounterpartyKind.EMPLOYEE]: 'کارمند',
  };

/** Tag put on everything that belongs to the affiliated businesses. */
export const AFFILIATE_TAG = 'کسب‌وکار اقماری';
