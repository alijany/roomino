import { EntityManager, QueryOrder } from '@mikro-orm/core';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { PaymentRequestStatus, TEHRAN_TZ } from '../finance.constants';
import { FinanceNotificationService } from './finance-notification.service';
import { RecurringExpenseService } from './recurring-expense.service';

/**
 * The module's scheduled work. These are the first `@Cron` jobs in the
 * codebase — `ScheduleModule` was registered but unused before this.
 *
 * Every job:
 *  - runs on Tehran civil time, because "8am" means 8am in the office;
 *  - is safe to run twice (nothing here is the only guard against duplicates);
 *  - swallows its own errors, so a bad night never stops the API.
 */
@Injectable()
export class FinanceScheduleService {
  private readonly logger = new Logger(FinanceScheduleService.name);

  constructor(
    private readonly em: EntityManager,
    private readonly recurring: RecurringExpenseService,
    private readonly notifications: FinanceNotificationService,
  ) {}

  /**
   * 09:00 Tehran — tells about recurring expenses on their last day. It never
   * creates a payment request.
   */
  @Cron('0 9 * * *', { name: 'finance-recurring', timeZone: TEHRAN_TZ })
  async handleRecurring(): Promise<void> {
    try {
      const { reminded } = await this.recurring.runDailyCycle();

      if (reminded) {
        this.logger.log(`هزینه‌های دوره‌ای: ${reminded} یادآور ارسال شد`);
      }
    } catch (error) {
      this.logger.error(
        `اجرای هزینه‌های دوره‌ای ناموفق بود: ${error?.message}`,
      );
    }
  }

  /** 09:00 Tehran — chase payments past their deadline. */
  @Cron('0 9 * * *', { name: 'finance-nudges', timeZone: TEHRAN_TZ })
  async handleNudges(): Promise<void> {
    try {
      const em = this.em.fork();
      const overdue = await em.find(
        PaymentRequestEntity,
        { dueDate: { $lt: new Date() }, status: PaymentRequestStatus.APPROVED },
        { orderBy: { dueDate: QueryOrder.ASC }, limit: 50 },
      );

      await this.notifications.notifyOverdue(overdue);
    } catch (error) {
      this.logger.error(`ارسال یادآورهای مالی ناموفق بود: ${error?.message}`);
    }
  }
}
