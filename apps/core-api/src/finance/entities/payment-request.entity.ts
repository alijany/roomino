import {
  Collection,
  Entity,
  Enum,
  Index,
  ManyToOne,
  OneToMany,
  Opt,
  Property,
  Unique,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import { Currency, PaymentRequestStatus } from '../finance.constants';
import { RecurringExpenseEntity } from './recurring-expense.entity';
import { RequestAttachmentEntity } from './request-attachment.entity';

/**
 * A payment the company has to make. What was actually paid lives in the cash
 * ledger: its transactions point back here.
 *
 * Money is an integer in the currency's minor unit (rial for IRR).
 */
@Entity()
@Index({ properties: ['status', 'dueDate'] })
// One request per schedule per cycle, so the daily job can safely run twice.
@Unique({ properties: ['recurringSource', 'dueDate'] })
export class PaymentRequestEntity extends BaseEntity {
  @ManyToOne(() => UserEntity)
  requester: UserEntity;

  @Property()
  title: string;

  @Property({ nullable: true, columnType: 'text' })
  description?: string;

  /** Zero when it was raised from a picture alone and nobody typed it. */
  @Property({ type: types.bigint })
  amountMinor: number;

  @Enum({ items: () => Currency, default: Currency.IRR })
  currency: Currency & Opt = Currency.IRR;

  /** A page that says what is to be paid and takes the payment. */
  @Property({ nullable: true, columnType: 'text' })
  link?: string;

  @Property({ nullable: true })
  accountName?: string;

  @Property({ nullable: true })
  accountNumber?: string;

  /** The payment is to go through the official books. */
  @Property({ default: false })
  official: boolean & Opt = false;

  @Enum({
    items: () => PaymentRequestStatus,
    default: PaymentRequestStatus.APPROVED,
  })
  status: PaymentRequestStatus & Opt = PaymentRequestStatus.APPROVED;

  @Property({ columnType: 'timestamptz' })
  dueDate: Date;

  @Property({ columnType: 'timestamptz', nullable: true })
  paidAt?: Date;

  @ManyToOne(() => RecurringExpenseEntity, { nullable: true })
  recurringSource?: RecurringExpenseEntity;

  /**
   * It pays the recurring expense's cycle dated `dueDate`: settling it in full
   * moves the schedule on. False for a payment of its own.
   */
  @Property({ default: true })
  coversCycle: boolean = true;

  /** Raised from one's own panel, so it shows there; Finance's own entries do not. */
  @Property({ default: false })
  selfService: boolean & Opt = false;

  @OneToMany(() => RequestAttachmentEntity, (a) => a.request)
  attachments = new Collection<RequestAttachmentEntity>(this);
}
