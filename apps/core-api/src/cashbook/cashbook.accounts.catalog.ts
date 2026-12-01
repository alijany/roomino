import { CashAccountType } from './cashbook.constants';

/**
 * The accounts the company already works with, keyed by the code the same
 * account has in the Tasmino panel — so a payment exported from there lands on
 * the right account without anyone choosing it. Seeded once at first boot;
 * after that the list is edited in the app. `official` is Tasmino's `is_legal`.
 */
export interface CashAccountSeed {
  tasminoCode: string;
  name: string;
  type: CashAccountType;
  bankName?: string;
  accountNumber?: string;
  official: boolean;
}

const bank = CashAccountType.CURRENT;
const deposit = CashAccountType.SAVINGS;
const gateway = CashAccountType.GATEWAY;

export const ACCOUNT_CATALOG: CashAccountSeed[] = [
  {
    tasminoCode: '001',
    name: 'پاسارگاد گلسار (۱۱۰)',
    type: bank,
    bankName: 'پاسارگاد',
    accountNumber: '1501.110.14404548.1',
    official: true,
  },
  {
    tasminoCode: '002',
    name: 'پاسارگاد گلسار (۸۱۰۰)',
    type: deposit,
    bankName: 'پاسارگاد',
    accountNumber: '1501.8100.14404548.1',
    official: true,
  },
  {
    tasminoCode: '003',
    name: 'پاسارگاد گلسار (۱۱۵)',
    type: bank,
    bankName: 'پاسارگاد',
    accountNumber: '1501.115.14404548.1',
    official: true,
  },
  {
    tasminoCode: '004',
    name: 'سامان',
    type: deposit,
    bankName: 'سامان',
    accountNumber: '9401.810.5125566.1',
    official: true,
  },
  {
    tasminoCode: '005',
    name: 'پاسارگاد کوتاه‌مدت نعمت‌زاده',
    type: deposit,
    bankName: 'پاسارگاد',
    accountNumber: '1501.8000.14625883.1',
    official: false,
  },
  {
    tasminoCode: '006',
    name: 'پاسارگاد پس‌انداز نعمت‌زاده',
    type: deposit,
    bankName: 'پاسارگاد',
    accountNumber: '1501.100.14625883.1',
    official: false,
  },
  {
    tasminoCode: '007',
    name: 'پی‌پینگ تسمینو',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '008',
    name: 'تجارت گلسار',
    type: bank,
    bankName: 'تجارت',
    accountNumber: '0177026905002',
    official: true,
  },
  {
    tasminoCode: '009',
    name: 'زرین‌پال نعمت‌زاده',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '010',
    name: 'زرین‌پال پادار',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '011',
    name: 'زرین دکس نعمت‌زاده',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '012',
    name: 'زرین دکس پادار',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '013',
    name: 'رسالت فرهام جوان‌بخت کلیدبری',
    type: bank,
    bankName: 'قرض‌الحسنه رسالت',
    official: false,
  },
  {
    tasminoCode: '014',
    name: 'زیبال فرهام جوان‌بخت کلیدبری',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '015',
    name: 'زیبال رابین تجارت وارنافرتاک',
    type: gateway,
    official: true,
  },
  {
    tasminoCode: '016',
    name: 'سپ فرهام جوان‌بخت',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '017',
    name: 'زیبال علیرضا پوراکبری',
    type: gateway,
    official: false,
  },
  {
    tasminoCode: '018',
    name: 'رسالت علیرضا پوراکبری',
    type: bank,
    bankName: 'قرض‌الحسنه رسالت',
    official: false,
  },
  {
    tasminoCode: '020',
    name: 'پاسارگاد سیده زینب پادار',
    type: bank,
    bankName: 'پاسارگاد',
    official: true,
  },
  {
    tasminoCode: '1501',
    name: 'کارت‌خوان پاسارگاد',
    type: CashAccountType.TERMINAL,
    bankName: 'پاسارگاد',
    official: true,
  },
  {
    tasminoCode: '1502',
    name: 'کارت‌خوان نعمت‌زاده',
    type: CashAccountType.TERMINAL,
    bankName: 'پاسارگاد',
    official: false,
  },
  {
    tasminoCode: '10681',
    name: 'محمد طاعتی',
    type: CashAccountType.PETTY,
    official: false,
  },
];
