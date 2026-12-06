import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SettingsModule } from '../settings/settings.module';
import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { RolesModule } from '../roles/roles.module';
import { S3StorageModule } from '../storage/s3-storage.module';
import { MyPaymentRequestController } from './controllers/my-payment-request.controller';
import { PayrollController } from './controllers/payroll.controller';
import { PayrollMeController } from './controllers/payroll-me.controller';
import { PayrollSettingController } from './controllers/payroll-setting.controller';
import { SalaryChangeController } from './controllers/salary-change.controller';
import { PaymentRequestController } from './controllers/payment-request.controller';
import { MyRecurringExpenseController } from './controllers/my-recurring-expense.controller';
import { RecurringExpenseController } from './controllers/recurring-expense.controller';
import { FinalSettlementController } from './controllers/final-settlement.controller';
import { FinalSettlementEntity } from './entities/final-settlement.entity';
import { FinalSettlementService } from './services/final-settlement.service';
import { AdvanceDeductionEntity } from './entities/advance-deduction.entity';
import { PayrollLineEntity } from './entities/payroll-line.entity';
import { PayrollSettingEntity } from './entities/payroll-setting.entity';
import { SalaryChangeEntity } from './entities/salary-change.entity';
import { PaymentRequestEntity } from './entities/payment-request.entity';
import { RecurringExpenseEntity } from './entities/recurring-expense.entity';
import { RequestAttachmentEntity } from './entities/request-attachment.entity';
import { FinanceAttachmentService } from './services/finance-attachment.service';
import { FinanceNotificationService } from './services/finance-notification.service';
import { FinanceScheduleService } from './services/finance-schedule.service';
import { CashbookModule } from '../cashbook/cashbook.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { PayrollService } from './services/payroll.service';
import { PayrollSettingService } from './services/payroll-setting.service';
import { SalaryChangeService } from './services/salary-change.service';
import { PaymentRequestService } from './services/payment-request.service';
import { RecurringExpenseService } from './services/recurring-expense.service';

/** Payables and recurring expenses, plus payroll, salaries and final settlement. */
@Module({
  imports: [
    SettingsModule,
    AttendanceModule,
    CashbookModule,
    MikroOrmModule.forFeature([
      AdvanceDeductionEntity,
      FinalSettlementEntity,
      PaymentRequestEntity,
      RequestAttachmentEntity,
      RecurringExpenseEntity,
      PayrollSettingEntity,
      SalaryChangeEntity,
      PayrollLineEntity,
    ]),
    NotificationModule,
    RolesModule,
    S3StorageModule,
  ],
  providers: [
    FinanceAttachmentService,
    FinanceNotificationService,
    PaymentRequestService,
    RecurringExpenseService,
    PayrollSettingService,
    SalaryChangeService,
    PayrollService,
    FinalSettlementService,
    FinanceScheduleService,
  ],
  controllers: [
    PaymentRequestController,
    MyPaymentRequestController,
    RecurringExpenseController,
    MyRecurringExpenseController,
    PayrollSettingController,
    SalaryChangeController,
    PayrollController,
    PayrollMeController,
    FinalSettlementController,
  ],
  exports: [PaymentRequestService],
})
export class FinanceModule {}
