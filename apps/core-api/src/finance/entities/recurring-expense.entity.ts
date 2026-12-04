import {
  Entity,
  Enum,
  Index,
  ManyToOne,
  Property,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from '../../libs/orm/orm.entity.base';
import { UserEntity } from '../../user/user.entity';
import {
  BillingCalendar,
  Currency,
  RecurrenceCycle,
} from '../finance.constants';

/**
 * A هزینه دوره‌ای — a subscription, bill or contract that comes round again:
 * Figma, the office internet, the rent.
 *
 * This is a *schedule*, not a payment. On each cycle it materialises a real
 * payable. Nothing is ever paid straight off a recurring row.
 */
@Entity()
@Index({ properties: ['nextDueDate', 'active'] })
export class RecurringExpenseEntity extends BaseEntity {
  @Property()
  title: string;

  /** Integer, minor unit of `currency` — same convention as everywhere else. */
  @Property({ type: types.bigint })
  amountMinor: number;

  @Enum({ items: () => Currency, default: Currency.IRR })
  currency: Currency = Currency.IRR;

  @Enum({ items: () => RecurrenceCycle, default: RecurrenceCycle.MONTHLY })
  cycle: RecurrenceCycle = RecurrenceCycle.MONTHLY;

  /** Only used when `cycle` is CUSTOM_DAYS. */
  @Property({ nullable: true })
  cycleDays?: number;

  /**
   * Which calendar the cycle advances on.
   *
   * Not cosmetic: a SaaS vendor bills on Gregorian months, while rent and most
   * local services in Iran fall on Jalali months. Advancing rent by a Gregorian
   * month drifts off the agreed day within a year.
   */
  @Enum({ items: () => BillingCalendar, default: BillingCalendar.GREGORIAN })
  calendar: BillingCalendar = BillingCalendar.GREGORIAN;

  /** When the subscription or contract began. */
  @Property({ columnType: 'timestamptz', nullable: true })
  startDate?: Date;

  @Property({ columnType: 'timestamptz' })
  nextDueDate: Date;

  /** Stop recurring after this date. Null means indefinitely. */
  @Property({ columnType: 'timestamptz', nullable: true })
  endDate?: Date;

  /**
   * Days before the due date to warn the owner, descending.
   * The first (largest) window is the one that asks for a renew/cancel decision.
   */
  @Property({ type: 'json' })
  reminderDays: number[] = [30, 14, 7, 1];

  /** How many days before the due date it counts as waiting to be paid. */
  @Property({ default: 4 })
  leadDays: number = 4;

  /**
   * The internal owner — who decides whether to renew. Reminders go to them,
   * not to Finance: Finance can pay it, but only the owner knows if we still
   * want it.
   */
  @ManyToOne(() => UserEntity)
  owner: UserEntity;

  @Property({ nullable: true, columnType: 'text' })
  description?: string;

  @Property({ default: true })
  active: boolean = true;

  /**
   * Largest reminder window already sent for the current cycle, so a daily job
   * doesn't re-send the same warning every morning. Reset when the cycle rolls.
   */
  @Property({ nullable: true })
  lastReminderDaysSent?: number;
}
