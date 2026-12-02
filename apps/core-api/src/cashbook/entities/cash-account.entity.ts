import { Entity, Enum, Property, Unique, types } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { CashAccountType } from '../cashbook.constants';

/** A place the company's money sits: a bank account, a deposit, the fund, petty cash. */
@Entity()
export class CashAccountEntity extends BaseEntity {
  @Property()
  name: string;

  @Enum({ items: () => CashAccountType, default: CashAccountType.CURRENT })
  type: CashAccountType = CashAccountType.CURRENT;

  @Property({ nullable: true })
  bankName?: string;

  /** Free text — the number or the last digits, whatever helps tell accounts apart. */
  @Property({ nullable: true })
  accountNumber?: string;

  /** Balance before the first recorded transaction, in rial. */
  @Property({ type: types.bigint, default: 0 })
  openingBalance: number = 0;

  /** رسمی or غیررسمی. Unofficial accounts are visible only to those who may see unofficial entries. */
  @Property({ default: true })
  official: boolean = true;

  /** The code of this account in the Tasmino panel — how its exports find it. */
  @Property({ nullable: true })
  @Unique()
  tasminoCode?: string;

  @Property({ nullable: true })
  notes?: string;

  @Property({ default: true })
  active: boolean = true;

  /** Where it sits in lists — the finance team puts the busy accounts first. */
  @Property({ default: 0 })
  sortOrder: number = 0;
}
