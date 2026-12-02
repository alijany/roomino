import { CashFlowClass, CashKind } from './cashbook.constants';

const O = CashKind.OUT;
const I = CashKind.IN;
const OP = CashFlowClass.OPERATING;
const INV = CashFlowClass.INVESTING;
const FIN = CashFlowClass.FINANCING;

export interface CatalogCategory {
  code: string;
  name: string;
  groupName: string;
  direction: CashKind;
  flowClass: CashFlowClass;
  /** Added after the first release: existing installs get it at boot. */
  addedLater?: boolean;
}

/**
 * The سرفصل list the company already uses, tidied: partner accounts are one
 * heading (the partner is the counterparty) and the affiliated businesses are
 * a tag, not a parallel set of codes.
 */
export const CATALOG: CatalogCategory[] = [
  // --- payments ---
  {
    code: '101',
    name: 'خرید دارایی‌های ثابت مشهود',
    groupName: 'دارایی‌ها',
    direction: O,
    flowClass: INV,
  },
  {
    code: '102',
    name: 'خرید امتیازات و دارایی‌های نامشهود',
    groupName: 'دارایی‌ها',
    direction: O,
    flowClass: INV,
  },
  {
    code: '201',
    name: 'خالص حقوق و دستمزد',
    groupName: 'حقوق و دستمزد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '202',
    name: 'بیمه ۳۰ درصد',
    groupName: 'حقوق و دستمزد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '203',
    name: 'بیمه تکمیلی',
    groupName: 'حقوق و دستمزد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '204',
    name: 'مالیات پرسنلی',
    groupName: 'حقوق و دستمزد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '206',
    name: 'هزینه گاز',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '211',
    name: 'فروش، بازاریابی و تبلیغات',
    groupName: 'بازاریابی و توسعه',
    direction: O,
    flowClass: OP,
  },
  {
    code: '212',
    name: 'طراحی، تدوین و برنامه‌نویسی',
    groupName: 'بازاریابی و توسعه',
    direction: O,
    flowClass: OP,
  },
  {
    code: '213',
    name: 'تولید محتوا برای تبلیغات و وب‌سایت',
    groupName: 'بازاریابی و توسعه',
    direction: O,
    flowClass: OP,
  },
  {
    code: '214',
    name: 'تحقیق و توسعه',
    groupName: 'بازاریابی و توسعه',
    direction: O,
    flowClass: OP,
  },
  {
    code: '215',
    name: 'روابط عمومی و مشتری',
    groupName: 'بازاریابی و توسعه',
    direction: O,
    flowClass: OP,
  },
  {
    code: '221',
    name: 'ملزومات اداری مصرفی',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '222',
    name: 'اجاره محل',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '223',
    name: 'شارژ ساختمان',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '224',
    name: 'برق',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '225',
    name: 'پست و مخابرات',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '226',
    name: 'اینترنت',
    groupName: 'فنی و آی‌تی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '227',
    name: 'اشتراک فنی و آی‌تی (دامنه، هاست، ابزار)',
    groupName: 'فنی و آی‌تی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '228',
    name: 'تعمیرات و نگهداری ساختمان و تجهیزات',
    groupName: 'دفتر و ساختمان',
    direction: O,
    flowClass: OP,
  },
  {
    code: '229',
    name: 'صبحانه',
    groupName: 'پذیرایی و رفت‌وآمد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '230',
    name: 'تشریفات و پذیرایی',
    groupName: 'پذیرایی و رفت‌وآمد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '231',
    name: 'ایاب و ذهاب',
    groupName: 'پذیرایی و رفت‌وآمد',
    direction: O,
    flowClass: OP,
  },
  {
    code: '232',
    name: 'اداری و قانونی',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '233',
    name: 'بیمه‌ای غیر پرسنلی',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '234',
    name: 'سایر هزینه‌های عملیاتی',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '260',
    name: 'تسویه با ناشرین',
    groupName: 'تسویه با ناشرین',
    direction: O,
    flowClass: OP,
    addedLater: true,
  },
  {
    code: '241',
    name: 'کارمزد بانکی',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '242',
    name: 'تسعیر ارز',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '251',
    name: 'مالیات سال جاری',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  {
    code: '252',
    name: 'سایر هزینه‌های غیر عملیاتی',
    groupName: 'اداری و مالی',
    direction: O,
    flowClass: OP,
  },
  {
    code: '300',
    name: 'تسهیلات بانکی',
    groupName: 'تأمین مالی',
    direction: O,
    flowClass: FIN,
  },
  {
    code: '301',
    name: 'پرداخت وام به پرسنل',
    groupName: 'وام و امانی',
    direction: O,
    flowClass: INV,
  },
  {
    code: '302',
    name: 'سایر پرداخت‌های امانی غیر تجاری',
    groupName: 'وام و امانی',
    direction: O,
    flowClass: INV,
  },
  {
    code: '400',
    name: 'جاری شرکا',
    groupName: 'تأمین مالی',
    direction: O,
    flowClass: FIN,
  },
  {
    code: '501',
    name: 'مالیات بر ارزش افزوده',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  {
    code: '502',
    name: 'مالیات تکلیفی',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  {
    code: '503',
    name: 'سایر حساب‌های واسط',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  {
    code: '601',
    name: 'مالیات و جرایم مالیاتی سال گذشته',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  {
    code: '602',
    name: 'سایر بدهی‌های سنواتی',
    groupName: 'مالیات و عوارض',
    direction: O,
    flowClass: OP,
  },
  // --- receipts ---
  {
    code: '911',
    name: 'سود سپرده بانکی',
    groupName: 'درآمدها',
    direction: I,
    flowClass: INV,
  },
  {
    code: '912',
    name: 'فروش دارایی‌ها',
    groupName: 'درآمدها',
    direction: I,
    flowClass: INV,
  },
  {
    code: '913',
    name: 'سایر درآمدهای غیر عملیاتی',
    groupName: 'درآمدها',
    direction: I,
    flowClass: OP,
  },
  {
    code: '921',
    name: 'وصول مطالبات (اقساط پرسنلی)',
    groupName: 'درآمدها',
    direction: I,
    flowClass: INV,
  },
  {
    code: '922',
    name: 'وصول مطالبات (سایر غیر تجاری)',
    groupName: 'درآمدها',
    direction: I,
    flowClass: INV,
  },
  {
    code: '930',
    name: 'درآمد فعالیت کسب‌وکارها',
    groupName: 'درآمدها',
    direction: I,
    flowClass: OP,
  },
  {
    code: '940',
    name: 'برگشت جاری شرکا / آورده شریک',
    groupName: 'تأمین مالی',
    direction: I,
    flowClass: FIN,
  },
];

/** Old affiliated-business codes: the matching heading plus the tag. */
export const AFFILIATE_CODE_MAP: Record<string, string> = {
  '701': '211',
  '702': '212',
  '703': '213',
  '704': '234',
};

/** Old per-partner codes all fold into one heading. */
export const PARTNER_CODES = ['401', '402', '403'];
