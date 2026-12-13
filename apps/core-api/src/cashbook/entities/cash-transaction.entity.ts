import {
  Collection,
  Entity,
  Enum,
  Index,
  ManyToMany,
  ManyToOne,
  Property,
  types,
} from '@mikro-orm/core';
import { PaymentRequestEntity } from '../../finance/entities/payment-request.entity';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import { CashKind } from '../cashbook.constants';
import { CashAccountEntity } from './cash-account.entity';
import { CashCategoryEntity } from './cash-category.entity';
import { CashCounterpartyEntity } from './cash-counterparty.entity';
import { CashTagEntity } from './cash-tag.entity';

/**
 * One movement of money. Never deleted: a wrong entry is voided, so the trail
 * stays complete and balances can always be re-derived.
 */
@Entity()
@Index({ properties: ['date'] })
@Index({ properties: ['periodYear', 'periodMonth'] })
export class CashTransactionEntity extends BaseEntity {
  @Enum({ items: () => CashKind })
  kind: CashKind;

  /** The day the money moved (Tehran civil date, `"YYYY-MM-DD"`). */
  @Property({ type: 'date' })
  date: string;

  /** The Jalali month the entry belongs to — it can differ from the payment day. */
  @Property()
  periodYear: number;

  @Property()
  periodMonth: number;

  /** Always positive, in rial. The kind decides which way it moves. */
  @Property({ type: types.bigint })
  amount: number;

  /** For a transfer, the account the money leaves. */
  @ManyToOne(() => CashAccountEntity)
  account: CashAccountEntity;

  /** Transfers only: the account the money arrives in. */
  @ManyToOne(() => CashAccountEntity, { nullable: true })
  toAccount?: CashAccountEntity;

  /** Not used by transfers. */
  @ManyToOne(() => CashCategoryEntity, { nullable: true })
  category?: CashCategoryEntity;

  @ManyToOne(() => CashCounterpartyEntity, { nullable: true })
  counterparty?: CashCounterpartyEntity;

  /** Someone paid just this once: a name only, not kept in the counterparties. */
  @Property({ nullable: true, length: 200 })
  payeeName?: string;

  /** The other side's account and کد/شناسه ملی, as they were for this payment. */
  @Property({ nullable: true, length: 34 })
  accountNumber?: string;

  @Property({ nullable: true, length: 20 })
  nationalId?: string;

  @Property({ nullable: true, length: 500 })
  description?: string;

  /** Set when this was recorded to pay a request; one request may take several. */
  @ManyToOne(() => PaymentRequestEntity, { nullable: true })
  paymentRequest?: PaymentRequestEntity;

  /** Bank tracking number or invoice number. */
  @Property({ nullable: true })
  reference?: string;

  /** رسمی (with a document) or غیررسمی. */
  @Property({ default: true })
  official: boolean = true;

  @ManyToMany(() => CashTagEntity)
  tags = new Collection<CashTagEntity>(this);

  @Property({ default: false })
  voided: boolean = false;

  @Property({ nullable: true })
  voidReason?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  createdBy?: UserEntity;

  @ManyToOne(() => UserEntity, { nullable: true })
  voidedBy?: UserEntity;

  /** Set on rows brought in from the old sheet, so importing twice adds nothing. */
  @Property({ nullable: true, unique: true })
  importKey?: string;

  /**
   * A finance person's check against the bank or the source: ticked as
   * matching, or flagged as not. Empty until someone looks.
   */
  @Property({ nullable: true, length: 10 })
  review?: 'checked' | 'mismatch';

  @ManyToOne(() => UserEntity, { nullable: true })
  reviewedBy?: UserEntity;

  @Property({ type: 'timestamp', nullable: true })
  reviewedAt?: Date;
}
