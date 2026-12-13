import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CashAccountType,
  CashCounterpartyKind,
  CashFlowClass,
  CashKind,
} from '../cashbook.constants';

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true';

// --- lookups -----------------------------------------------------------------

export class CreateCashAccountDto {
  @IsString()
  @IsNotEmpty({ message: 'نام حساب را وارد کنید' })
  @MaxLength(150)
  name: string;

  @IsOptional() @IsEnum(CashAccountType) type?: CashAccountType;
  @IsOptional() @IsString() @MaxLength(100) bankName?: string;
  @IsOptional() @IsString() @MaxLength(100) accountNumber?: string;
  @IsOptional() @IsString() @MaxLength(20) tasminoCode?: string;
  @IsOptional() @Type(() => Number) @IsInt() openingBalance?: number;
  @IsOptional() @IsBoolean() official?: boolean;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateCashAccountDto extends CreateCashAccountDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) name: string;
}

export class ReorderCashAccountsDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  ids: number[];
}

export class SetRecurringAccessDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  userIds: number[];
}

export class CreateCashCategoryDto {
  @IsString()
  @IsNotEmpty({ message: 'کد سرفصل را وارد کنید' })
  @MaxLength(20)
  code: string;

  @IsString()
  @IsNotEmpty({ message: 'نام سرفصل را وارد کنید' })
  @MaxLength(150)
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'گروه سرفصل را وارد کنید' })
  @MaxLength(100)
  groupName: string;

  @IsEnum(CashKind) direction: CashKind;
  @IsEnum(CashFlowClass) flowClass: CashFlowClass;
  @IsOptional() @Type(() => Number) @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateCashCategoryDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) name?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) groupName?: string;
  @IsOptional() @IsEnum(CashFlowClass) flowClass?: CashFlowClass;
  @IsOptional() @Type(() => Number) @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateCashCounterpartyDto {
  @IsString()
  @IsNotEmpty({ message: 'نام طرف‌حساب را وارد کنید' })
  @MaxLength(200)
  name: string;

  @IsOptional() @IsEnum(CashCounterpartyKind) kind?: CashCounterpartyKind;
  @IsOptional() @IsString() @MaxLength(100) bankName?: string;
  @IsOptional() @IsString() @MaxLength(150) accountHolder?: string;
  @IsOptional() @IsString() @MaxLength(34) accountNumber?: string;

  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MaxLength(20) insuranceWorkshopCode?: string;
  @IsOptional() @IsString() @MaxLength(20) nationalId?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsBoolean() official?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateCashCounterpartyDto extends CreateCashCounterpartyDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) name: string;
}

export class CreateCashTagDto {
  @IsString()
  @IsNotEmpty({ message: 'نام برچسب را وارد کنید' })
  @MaxLength(60)
  name: string;

  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateCashTagDto extends CreateCashTagDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) name: string;
}

// --- transactions ------------------------------------------------------------

export class CreateCashTransactionDto {
  @IsEnum(CashKind) kind: CashKind;

  /** Gregorian `YYYY-MM-DD`; the client converts from the Jalali picker. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'تاریخ نامعتبر است' })
  date: string;

  /** Rial, positive. */
  @Type(() => Number)
  @IsInt({ message: 'مبلغ نامعتبر است' })
  @Min(1, { message: 'مبلغ باید بیشتر از صفر باشد' })
  amount: number;

  @Type(() => Number) @IsInt() accountId: number;
  @IsOptional() @Type(() => Number) @IsInt() toAccountId?: number;
  @IsOptional() @Type(() => Number) @IsInt() categoryId?: number;
  @IsOptional() @Type(() => Number) @IsInt() counterpartyId?: number;

  /** A name typed in place of picking a counterparty. */
  @IsOptional() @IsString() @MaxLength(200) counterpartyName?: string;
  /** Keep that name in the counterparties; otherwise it stays on this entry. */
  @IsOptional() @IsBoolean() saveCounterparty?: boolean;
  @IsOptional() @IsString() @MaxLength(34) accountNumber?: string;
  @IsOptional() @IsString() @MaxLength(20) nationalId?: string;

  /** Defaults to the Jalali month of `date`. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1400) periodYear?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) periodMonth?: number;

  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(100) reference?: string;
  @IsOptional() @IsBoolean() official?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Type(() => Number)
  @IsInt({ each: true })
  tagIds?: number[];
}

const toIdList = ({ value }: { value: unknown }) =>
  (Array.isArray(value) ? value : String(value ?? '').split(','))
    .map((v) => String(v).trim())
    .filter(Boolean)
    .map(Number);

export class ListCashTransactionsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit?: number;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string;
  @IsOptional() @IsEnum(CashKind) kind?: CashKind;
  /** Comma-separated ids in the query string: `?accountIds=1,2`. */
  @IsOptional()
  @Transform(toIdList)
  @IsArray()
  @IsInt({ each: true })
  accountIds?: number[];
  @IsOptional()
  @Transform(toIdList)
  @IsArray()
  @IsInt({ each: true })
  categoryIds?: number[];
  @IsOptional() @Type(() => Number) @IsInt() counterpartyId?: number;
  @IsOptional() @Type(() => Number) @IsInt() tagId?: number;
  @IsOptional() @IsString() text?: string;

  @IsOptional() @Transform(toBool) @IsBoolean() official?: boolean;
  @IsOptional() @Transform(toBool) @IsBoolean() includeVoided?: boolean;
  /** Only the voided ones. */
  @IsOptional() @Transform(toBool) @IsBoolean() voidedOnly?: boolean;
}

export class VoidCashTransactionDto {
  @IsString()
  @IsNotEmpty({ message: 'دلیل ابطال را بنویسید' })
  @MaxLength(300)
  reason: string;
}

/** `null` takes the mark off again. */
export class ReviewCashDto {
  @IsOptional()
  @IsIn(['checked', 'mismatch'])
  status?: 'checked' | 'mismatch' | null;
}

// --- import ------------------------------------------------------------------

export class ImportRowDto {
  @IsEnum([CashKind.IN, CashKind.OUT]) kind: CashKind;
  /** Jalali, `1405/01/31` or `14050131`. */
  @IsString() date: string;
  /** Toman, as written in the sheet. */
  @IsString() amount: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() counterparty?: string;
  /** `رسمی` / `غیررسمی` */
  @IsOptional() @IsString() official?: string;
  @IsString() account: string;
  @IsOptional() @IsString() month?: string;
  @IsString() code: string;
}

export class ImportCashDto {
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => ImportRowDto)
  rows: ImportRowDto[];

  @IsOptional() @IsBoolean() dryRun?: boolean;
}

// --- reports -----------------------------------------------------------------

export class MonthlyReportDto {
  @Type(() => Number) @IsInt() @Min(1400) year: number;
  @IsOptional() @Type(() => Number) @IsInt() tagId?: number;
  @IsOptional() @Transform(toBool) @IsBoolean() official?: boolean;
}

// --- account monitoring ---------------------------------------------------------

export class DailyBalancesDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string;
}

export class ExportMovementsDto extends DailyBalancesDto {
  /** Only what came in, or only what went out; both when left out. */
  @IsOptional()
  @IsIn(['in', 'out'])
  side?: 'in' | 'out';
}

export class ReconcileAccountDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'تاریخ نامعتبر است' })
  date: string;

  /** Rial, what the bank showed at the end of that day. */
  @Type(() => Number)
  @IsInt({ message: 'موجودی نامعتبر است' })
  bankBalance: number;

  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
