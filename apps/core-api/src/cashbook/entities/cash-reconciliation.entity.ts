import {
  Entity,
  Index,
  ManyToOne,
  Property,
  Unique,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import { CashAccountEntity } from './cash-account.entity';

/**
 * «مغایرت‌گیری» — the balance the bank showed for an account on a day, kept
 * next to what the ledger said at that moment. The difference is re-derived on
 * every read, so a later correction shows up as a new gap rather than hiding.
 */
@Entity()
@Unique({ properties: ['account', 'date'] })
@Index({ properties: ['date'] })
export class CashReconciliationEntity extends BaseEntity {
  @ManyToOne(() => CashAccountEntity)
  account: CashAccountEntity;

  /** The day the bank balance is for (end of day). */
  @Property({ type: 'date' })
  date: string;

  /** What the bank showed, in rial. */
  @Property({ type: types.bigint })
  bankBalance: number;

  /** What the ledger said when this was recorded, in rial. */
  @Property({ type: types.bigint })
  bookBalance: number;

  @Property({ nullable: true, length: 500 })
  note?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  createdBy?: UserEntity;
}
