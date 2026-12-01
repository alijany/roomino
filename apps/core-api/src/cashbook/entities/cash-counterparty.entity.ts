import { Entity, Enum, Property } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { CashCounterpartyKind } from '../cashbook.constants';

/** طرف‌حساب — whoever the money went to or came from. One row per person. */
@Entity()
export class CashCounterpartyEntity extends BaseEntity {
  @Property()
  name: string;

  @Enum({
    items: () => CashCounterpartyKind,
    default: CashCounterpartyKind.PERSON,
  })
  kind: CashCounterpartyKind = CashCounterpartyKind.PERSON;

  @Property({ nullable: true })
  notes?: string;

  @Property({ default: true })
  active: boolean = true;
}
