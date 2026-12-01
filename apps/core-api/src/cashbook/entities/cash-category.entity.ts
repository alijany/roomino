import { Entity, Enum, Property, Unique } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { CashFlowClass, CashKind } from '../cashbook.constants';

/**
 * A سرفصل: what a transaction was for (rent, SaaS, interest…). The `code` is
 * the number the finance sheet has always used, so old and new reports line up.
 */
@Entity()
export class CashCategoryEntity extends BaseEntity {
  @Property()
  @Unique()
  code: string;

  @Property()
  name: string;

  /** Heading it is listed under in pickers and reports. */
  @Property()
  groupName: string;

  /** Which transactions can use it: `in` or `out`. */
  @Enum({ items: () => CashKind, default: CashKind.OUT })
  direction: CashKind = CashKind.OUT;

  @Enum({ items: () => CashFlowClass, default: CashFlowClass.OPERATING })
  flowClass: CashFlowClass = CashFlowClass.OPERATING;

  @Property({ default: 0 })
  sortOrder: number = 0;

  @Property({ default: true })
  active: boolean = true;
}
