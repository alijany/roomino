import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { CashbookController } from './controllers/cashbook.controller';
import { CashAccountEntity } from './entities/cash-account.entity';
import { CashCategoryEntity } from './entities/cash-category.entity';
import { CashCounterpartyEntity } from './entities/cash-counterparty.entity';
import { CashReconciliationEntity } from './entities/cash-reconciliation.entity';
import { CashTagEntity } from './entities/cash-tag.entity';
import { CashTransactionAttachmentEntity } from './entities/cash-transaction-attachment.entity';
import { CashTransactionLineEntity } from './entities/cash-transaction-line.entity';
import { CashTransactionEntity } from './entities/cash-transaction.entity';
import { NotificationModule } from '../notification/notification.module';
import { S3StorageModule } from '../storage/s3-storage.module';
import { RecurringAccessService } from './services/recurring-access.service';
import { CashbookTelegramService } from './services/cashbook-telegram.service';
import { CashbookAccountService } from './services/cashbook-account.service';
import { CashbookAttachmentService } from './services/cashbook-attachment.service';
import { CashbookImportService } from './services/cashbook-import.service';
import { CashbookLookupService } from './services/cashbook-lookup.service';
import { CashbookReportService } from './services/cashbook-report.service';
import { CashbookTasminoService } from './services/cashbook-tasmino.service';
import { CashbookTransactionService } from './services/cashbook-transaction.service';

/**
 * حسابداری نقدی — a cash ledger for what the company pays and receives outside
 * the system: accounts, categories, transactions, balances and the monthly
 * cash-flow report. Independent of the payment-request flow in `finance/`.
 */
@Module({
  imports: [
    MikroOrmModule.forFeature([
      CashAccountEntity,
      CashCategoryEntity,
      CashCounterpartyEntity,
      CashReconciliationEntity,
      CashTagEntity,
      CashTransactionEntity,
      CashTransactionLineEntity,
      CashTransactionAttachmentEntity,
    ]),
    S3StorageModule,
    NotificationModule,
  ],
  controllers: [CashbookController],
  providers: [
    CashbookAccountService,
    CashbookAttachmentService,
    CashbookTasminoService,
    CashbookLookupService,
    CashbookTransactionService,
    CashbookReportService,
    CashbookImportService,
    CashbookTelegramService,
    RecurringAccessService,
  ],
  exports: [
    CashbookAttachmentService,
    CashbookTelegramService,
    RecurringAccessService,
  ],
})
export class CashbookModule {}
