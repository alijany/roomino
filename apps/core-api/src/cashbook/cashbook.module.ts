import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { CashbookController } from './controllers/cashbook.controller';
import { CashAccountEntity } from './entities/cash-account.entity';
import { CashCategoryEntity } from './entities/cash-category.entity';
import { CashCounterpartyEntity } from './entities/cash-counterparty.entity';
import { CashReconciliationEntity } from './entities/cash-reconciliation.entity';
import { CashTagEntity } from './entities/cash-tag.entity';
import { CashTransactionEntity } from './entities/cash-transaction.entity';
import { CashbookAccountService } from './services/cashbook-account.service';
import { CashbookImportService } from './services/cashbook-import.service';
import { CashbookLookupService } from './services/cashbook-lookup.service';
import { CashbookReportService } from './services/cashbook-report.service';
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
    ]),
  ],
  controllers: [CashbookController],
  providers: [
    CashbookAccountService,
    CashbookLookupService,
    CashbookTransactionService,
    CashbookReportService,
    CashbookImportService,
  ],
})
export class CashbookModule {}
