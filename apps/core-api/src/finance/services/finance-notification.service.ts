import { Injectable, Logger } from '@nestjs/common';
import { CashbookTelegramService } from '../../cashbook/services/cashbook-telegram.service';
import { NotificationCategory } from '../../notification/notification.constants';
import { NotificationPreferenceService } from '../../notification/services/notification-preference.service';
import { NotificationService } from '../../notification/services/notification.service';
import { Role, rolesImplying } from '../../roles/roles.constants';
import { RolesService } from '../../roles/roles.service';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { Currency } from '../finance.constants';
import { formatTomanFa, readBigint, toRial } from '../utils/money.util';
import { daysUntil } from '../utils/recurrence.util';

/**
 * Turns lifecycle transitions into Persian notifications, on top of the
 * existing multi-channel NotificationService (SMS / Telegram, auto-detected
 * from the user's profile).
 *
 * Notification failures never fail the action that triggered them.
 */
@Injectable()
export class FinanceNotificationService {
  private readonly logger = new Logger(FinanceNotificationService.name);

  constructor(
    private readonly notificationService: NotificationService,
    private readonly rolesService: RolesService,
    private readonly preferences: NotificationPreferenceService,
    private readonly financeGroup: CashbookTelegramService,
  ) {}

  /**
   * Whether the user has explicitly muted the finance category.
   *
   * Deliberately *not* `NotificationPreferenceService.isNotificationEnabled()`:
   * that returns false when no preference row exists, which would silence
   * everyone who has never opened the settings page. Absence of a preference
   * means "not muted".
   */
  private async isMuted(userId: number): Promise<boolean> {
    try {
      const preference = await this.preferences.getPreferenceByCategory(
        userId,
        NotificationCategory.FINANCE,
      );

      return preference ? !preference.enabled : false;
    } catch {
      return false;
    }
  }

  /** Human-readable amount for a notification body. */
  private amountText(request: PaymentRequestEntity): string {
    const amount = readBigint(request.amountMinor);

    if (request.currency === Currency.IRR) {
      return formatTomanFa(toRial(amount, Currency.IRR));
    }

    const major = amount / 100;
    return `${major.toLocaleString('fa-IR')} ${request.currency}`;
  }

  private link(request: PaymentRequestEntity): string {
    return `/admin/finance/queue?request=${request.id}`;
  }

  private async safeSend(
    userId: number,
    message: string,
    priority: 'low' | 'normal' | 'high',
    metadata: Record<string, unknown>,
  ) {
    try {
      await this.notificationService.sendToUser(userId, message, {
        priority,
        metadata,
      });
    } catch (error) {
      this.logger.warn(
        `ارسال اعلان مالی برای کاربر ${userId} ناموفق بود: ${error?.message}`,
      );
    }
  }

  /** Everyone currently holding a role, used to reach "the approvers". */
  private async usersWithRole(role: Role): Promise<number[]> {
    const [roles] = await this.rolesService.findAll(
      { role: { $in: rolesImplying(role) } },
      { populate: ['user'] as never },
    );

    return [
      ...new Set(
        roles
          .map((entry) => entry.user?.id)
          .filter((id): id is number => Boolean(id)),
      ),
    ];
  }

  private scheduleAmount(schedule: {
    amountMinor: number;
    currency: Currency;
  }): string {
    const minor = readBigint(schedule.amountMinor);
    return schedule.currency === Currency.IRR
      ? formatTomanFa(toRial(minor, Currency.IRR))
      : `${(minor / 100).toLocaleString('fa-IR')} ${schedule.currency}`;
  }

  /**
   * The heads-up before a recurring expense is due, told only to the finance
   * group. False when there is no group to tell.
   */
  notifyRecurringSoon(schedule: {
    title: string;
    amountMinor: number;
    currency: Currency;
    nextDueDate: Date;
  }) {
    return this.financeGroup.announceRecurring({
      title: schedule.title,
      amount: this.scheduleAmount(schedule),
      days: daysUntil(schedule.nextDueDate),
    });
  }

  /**
   * The last day of a recurring expense: the finance group and the owner.
   * Without a group, everyone in Finance is told one by one. Whoever muted the
   * finance category is left alone.
   */
  async notifyRecurringDue(schedule: {
    id: number;
    title: string;
    amountMinor: number;
    currency: Currency;
    nextDueDate: Date;
    owner: { id: number };
  }) {
    const inGroup = await this.notifyRecurringSoon(schedule);
    const when =
      daysUntil(schedule.nextDueDate) < 0
        ? 'سررسیدش گذشته'
        : 'امروز سررسید است';
    const message = `«${schedule.title}» ${when} — ${this.scheduleAmount(
      schedule,
    )}.`;

    const recipients = new Set([
      ...(inGroup ? [] : await this.usersWithRole(Role.FINANCE)),
      schedule.owner.id,
    ]);

    for (const id of recipients) {
      if (await this.isMuted(id)) continue;
      await this.safeSend(id, message, 'high', {
        recurringExpenseId: schedule.id,
        link: '/admin/finance/recurring',
      });
    }
  }

  /** Tells whoever raised a request that it is paid, with the tracking number. */
  async notifyPaid(
    request: PaymentRequestEntity,
    payments: { amount: number; reference?: string }[],
  ) {
    const userId = request.requester.id;
    if (await this.isMuted(userId)) return;

    const total = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const references = payments.map((p) => p.reference).filter(Boolean);
    const message =
      `درخواست پرداخت «${request.title}» پرداخت شد — ${formatTomanFa(total)}.` +
      (references.length ? ` شمارهٔ پیگیری: ${references.join('، ')}` : '');

    await this.safeSend(userId, message, 'normal', {
      paymentRequestId: request.id,
      link: request.selfService
        ? `/dashboard/payment-requests?request=${request.id}`
        : this.link(request),
    });
  }

  /** A payment is past its deadline and still sitting in the queue. */
  async notifyOverdue(requests: PaymentRequestEntity[]) {
    if (requests.length === 0) {
      return;
    }

    const message =
      `${requests.length.toLocaleString(
        'fa-IR',
      )} درخواست پرداخت از مهلت خود گذشته‌اند. ` +
      `نزدیک‌ترین: «${requests[0].title}».`;

    const financeUsers = await this.usersWithRole(Role.FINANCE);

    await Promise.all(
      financeUsers.map((id) =>
        this.safeSend(id, message, 'high', {
          link: '/admin/finance/queue',
        }),
      ),
    );
  }
}
