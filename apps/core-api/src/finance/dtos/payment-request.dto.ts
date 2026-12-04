import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { Currency, PaymentRequestStatus } from '../finance.constants';

/** Pictures, a title and an amount, or just a link; with a note. */
export class PaymentRequestDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'لینک پرداخت معتبر نیست' },
  )
  @MaxLength(2000)
  link?: string;
  @IsOptional() @IsString() @MaxLength(200) accountName?: string;
  @IsOptional() @IsString() @MaxLength(100) accountNumber?: string;
  @IsOptional() @IsBoolean() official?: boolean;
  /** Files about to be uploaded to a new request. */
  @IsOptional() @IsInt() @Min(0) fileCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'مبلغ باید عدد صحیح باشد' })
  @Min(1, { message: 'مبلغ باید بزرگ‌تر از صفر باشد' })
  amountMinor?: number;

  @IsOptional()
  @IsEnum(Currency, { message: 'واحد پول نامعتبر است' })
  currency?: Currency;
}

export class LinkCashTransactionDto {
  @Type(() => Number)
  @IsInt()
  cashTransactionId: number;

  /** This payment finishes the request; otherwise more are to come. */
  @IsBoolean()
  settles: boolean;
}

export class ListPaymentRequestsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit?: number;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.split(',').map((v) => v.trim()) : value,
  )
  @IsArray()
  @IsEnum(PaymentRequestStatus, { each: true })
  status?: PaymentRequestStatus[];

  @IsOptional() @IsString() text?: string;
  @IsOptional() @IsISO8601() createdFrom?: string;
  @IsOptional() @IsISO8601() createdTo?: string;
  @IsOptional() @Type(() => Number) @IsInt() requesterId?: number;
}
