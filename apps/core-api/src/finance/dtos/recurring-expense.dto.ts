import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  BillingCalendar,
  Currency,
  RecurrenceCycle,
} from '../finance.constants';

export class CreateRecurringExpenseDto {
  @IsString()
  @IsNotEmpty({ message: 'عنوان هزینه دوره‌ای را وارد کنید' })
  @MaxLength(200)
  title: string;

  @Type(() => Number)
  @IsInt({ message: 'مبلغ باید عدد صحیح باشد' })
  @Min(1, { message: 'مبلغ باید بزرگ‌تر از صفر باشد' })
  amountMinor: number;

  @IsEnum(Currency) currency: Currency;
  @IsEnum(RecurrenceCycle) cycle: RecurrenceCycle;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) cycleDays?: number;
  @IsOptional() @IsEnum(BillingCalendar) calendar?: BillingCalendar;

  @IsOptional()
  @IsISO8601({}, { message: 'تاریخ شروع نامعتبر است' })
  startDate?: string;

  @IsISO8601({}, { message: 'تاریخ سررسید بعدی نامعتبر است' })
  nextDueDate: string;

  @IsOptional() @IsISO8601() endDate?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6, { message: 'حداکثر شش یادآور می‌توانید تعیین کنید' })
  @IsInt({ each: true })
  reminderDays?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(365)
  leadDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() ownerId?: number;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateRecurringExpenseDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) title?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) amountMinor?: number;
  @IsOptional() @IsEnum(Currency) currency?: Currency;
  @IsOptional() @IsEnum(RecurrenceCycle) cycle?: RecurrenceCycle;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) cycleDays?: number;
  @IsOptional() @IsEnum(BillingCalendar) calendar?: BillingCalendar;
  @IsOptional() @IsISO8601() startDate?: string;
  @IsOptional() @IsISO8601() nextDueDate?: string;
  @IsOptional() @IsISO8601() endDate?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsInt({ each: true })
  reminderDays?: number[];
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(365)
  leadDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() ownerId?: number;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class ListRecurringDto {
  /** Bounds on the next due date. */
  @IsOptional() @IsISO8601() dueFrom?: string;
  @IsOptional() @IsISO8601() dueTo?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit?: number;
  @IsOptional() @IsString() text?: string;
  @IsOptional() @IsIn(['active', 'inactive', 'all']) state?: string;
  /** «due»: waiting to be paid. «queued»: has an unpaid request. */
  @IsOptional() @IsIn(['due', 'queued']) payment?: string;
  @IsOptional() @IsEnum(RecurrenceCycle) cycle?: RecurrenceCycle;
  @IsOptional() @Type(() => Number) @IsInt() ownerId?: number;
}

export class CreateRecurringRequestDto {
  /** Whether it pays the coming cycle, or is a payment of its own. */
  @IsOptional() @IsBoolean() coversCycle?: boolean;
}
