import { Entity, Property, Unique } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';

/** A free label on a transaction — for slicing reports by business or topic. */
@Entity()
export class CashTagEntity extends BaseEntity {
  @Property()
  @Unique()
  name: string;

  @Property({ default: true })
  active: boolean = true;
}
