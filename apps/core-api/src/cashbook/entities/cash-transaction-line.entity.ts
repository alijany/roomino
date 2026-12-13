import {
  Entity,
  Index,
  ManyToOne,
  Property,
  Unique,
  types,
} from '@mikro-orm/core';
import { UserEntity } from '../../user/user.entity';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { CashTransactionEntity } from './cash-transaction.entity';

/**
 * One payment inside a batch transaction brought in from the Tasmino panel.
 * The ledger keeps the batch as a single row — the way the bank sees it — and
 * keeps who got what here, for when a day has to be checked line by line.
 */
@Entity()
@Index({ properties: ['transaction'] })
export class CashTransactionLineEntity extends BaseEntity {
  @ManyToOne(() => CashTransactionEntity)
  transaction: CashTransactionEntity;

  /** The payment's id in the Tasmino panel (`tasmino:72621`) — importing a line twice adds nothing. */
  @Property()
  @Unique()
  sourceId: string;

  /** Who was paid. */
  @Property({ nullable: true })
  payee?: string;

  /** Rial, positive. */
  @Property({ type: types.bigint })
  amount: number;

  @Property({ nullable: true, length: 500 })
  note?: string;

  /** The operator who made the payment in the panel. */
  @Property({ nullable: true })
  operator?: string;

  /** When the panel created it, as written there (`1405-09-09 10:11:04`). */
  @Property({ nullable: true })
  sourceCreatedAt?: string;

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
