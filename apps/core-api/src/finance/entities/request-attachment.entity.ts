import { Entity, ManyToOne, Property } from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import { PaymentRequestEntity } from './payment-request.entity';

/** A picture or PDF of the bill. */
@Entity()
export class RequestAttachmentEntity extends BaseEntity {
  @ManyToOne(() => PaymentRequestEntity)
  request: PaymentRequestEntity;

  /**
   * Object key inside the bucket, not a URL. The public URL is derived on read
   * so access can be tightened to presigned URLs without a data migration.
   */
  @Property()
  storageKey: string;

  @Property()
  url: string;

  @Property()
  filename: string;

  @Property()
  mimeType: string;

  @Property()
  sizeBytes: number;

  @ManyToOne(() => UserEntity, { nullable: true })
  uploadedBy?: UserEntity;
}
