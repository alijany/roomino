import { Entity, Index, ManyToOne, Property } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import { CashTransactionEntity } from './cash-transaction.entity';

/** A receipt, invoice or bank slip kept with a transaction. */
@Entity()
@Index({ properties: ['transaction'] })
export class CashTransactionAttachmentEntity extends BaseEntity {
  @ManyToOne(() => CashTransactionEntity)
  transaction: CashTransactionEntity;

  /** Object key in the bucket — files are private, read through short-lived links. */
  @Property()
  storageKey: string;

  @Property()
  filename: string;

  @Property()
  mimeType: string;

  @Property()
  sizeBytes: number;

  @ManyToOne(() => UserEntity, { nullable: true })
  uploadedBy?: UserEntity;
}
