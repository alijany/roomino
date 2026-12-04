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

  /** Where to pay them — all optional, filled in when known. */
  @Property({ nullable: true })
  bankName?: string;

  @Property({ nullable: true })
  accountHolder?: string;

  /** Account number, شبا or card number — whichever they gave. */
  @Property({ nullable: true, length: 34 })
  accountNumber?: string;

  @Property({ nullable: true, length: 20 })
  phone?: string;

  /** کد ملی or شناسهٔ ملی — also what tells two spellings of one name apart. */
  @Property({ nullable: true, length: 20 })
  nationalId?: string;

  /** کد کارگاه at social insurance. */
  @Property({ nullable: true, length: 20 })
  insuranceWorkshopCode?: string;

  @Property({ nullable: true })
  notes?: string;

  /** رسمی or غیررسمی — whether dealings with them are documented. New ones start as غیررسمی until someone confirms. */
  @Property({ default: false })
  official: boolean = false;

  @Property({ default: true })
  active: boolean = true;
}
