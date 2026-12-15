import { EntityManager } from '@mikro-orm/postgresql';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { S3StorageService } from '../../storage/s3-storage.service';
import { UserEntity } from '../../user/user.entity';
import { CashTransactionAttachmentEntity } from '../entities/cash-transaction-attachment.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

const FOLDER = 'cashbook-attachments';
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
];

/** Files kept with a ledger transaction: stored private, opened through signed links. */
@Injectable()
export class CashbookAttachmentService {
  private readonly logger = new Logger(CashbookAttachmentService.name);

  constructor(
    private readonly em: EntityManager,
    private readonly storage: S3StorageService,
  ) {}

  private async transaction(id: number, canSeeUnofficial: boolean) {
    const tx = await this.em.findOne(CashTransactionEntity, { id });
    if (!tx || (!tx.official && !canSeeUnofficial)) {
      throw new NotFoundException('تراکنش یافت نشد');
    }
    return tx;
  }

  private async view(a: CashTransactionAttachmentEntity) {
    let url: string | null = null;
    try {
      url = await this.storage.getSignedReadUrl(a.storageKey);
    } catch (error) {
      this.logger.warn(`signing ${a.storageKey} failed: ${error?.message}`);
    }
    return {
      id: a.id,
      filename: a.filename,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      createdAt: a.created_at,
      url,
    };
  }

  /** The files of several entries, for a caller that has checked access itself. */
  async filesFor(transactionIds: number[]) {
    if (!transactionIds.length) return [];
    const rows = await this.em.find(
      CashTransactionAttachmentEntity,
      { transaction: { $in: transactionIds } },
      { orderBy: { id: 'ASC' } },
    );
    return Promise.all(
      rows.map(async (a) => ({
        transactionId: a.transaction.id,
        ...(await this.view(a)),
      })),
    );
  }

  async list(transactionId: number, canSeeUnofficial: boolean) {
    await this.transaction(transactionId, canSeeUnofficial);
    const rows = await this.em.find(
      CashTransactionAttachmentEntity,
      { transaction: transactionId },
      { orderBy: { id: 'ASC' } },
    );
    return { items: await Promise.all(rows.map((a) => this.view(a))) };
  }

  async upload(
    transactionId: number,
    file: Express.Multer.File,
    user: UserEntity,
    canSeeUnofficial: boolean,
  ) {
    const tx = await this.transaction(transactionId, canSeeUnofficial);
    if (!file) throw new BadRequestException('فایلی انتخاب نشده است');
    if (!ALLOWED.includes(file.mimetype)) {
      throw new BadRequestException(
        'فقط تصویر (JPG، PNG، WebP) و PDF پذیرفته می‌شود',
      );
    }
    if (file.size > MAX_BYTES) {
      throw new BadRequestException('حجم فایل بیش از ۱۰ مگابایت است');
    }

    const extension = file.originalname.split('.').pop() ?? 'bin';
    const filename = `${uuidv4()}.${extension}`;
    await this.storage.uploadBuffer(
      file.buffer,
      filename,
      file.mimetype,
      FOLDER,
      'private',
    );

    const attachment = this.em.create(CashTransactionAttachmentEntity, {
      transaction: tx,
      storageKey: `${FOLDER}/${filename}`,
      filename: Buffer.from(file.originalname, 'latin1').toString('utf8'),
      mimeType: file.mimetype,
      sizeBytes: file.size,
      uploadedBy: user,
    });
    await this.em.persistAndFlush(attachment);
    return this.view(attachment);
  }

  async remove(
    transactionId: number,
    attachmentId: number,
    canSeeUnofficial: boolean,
  ) {
    await this.transaction(transactionId, canSeeUnofficial);
    const attachment = await this.em.findOne(CashTransactionAttachmentEntity, {
      id: attachmentId,
      transaction: transactionId,
    });
    if (!attachment) throw new NotFoundException('پیوست یافت نشد');
    try {
      await this.storage.deleteObject(attachment.storageKey);
    } catch (error) {
      // The row is the source of truth; a stranded object only costs storage.
      this.logger.warn(`deleting ${attachment.storageKey}: ${error?.message}`);
    }
    await this.em.removeAndFlush(attachment);
    return { ok: true };
  }

  /**
   * Takes every file of a transaction that is being deleted out of the bucket
   * and marks its rows for removal; the caller flushes.
   */
  async discardFor(transactionId: number) {
    const rows = await this.em.find(CashTransactionAttachmentEntity, {
      transaction: transactionId,
    });
    for (const attachment of rows) {
      try {
        await this.storage.deleteObject(attachment.storageKey);
      } catch (error) {
        this.logger.warn(
          `deleting ${attachment.storageKey}: ${error?.message}`,
        );
      }
    }
    this.em.remove(rows);
  }
}
