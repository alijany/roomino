import type { PendingRequest } from '../services/payment-request.service';
import { isDue } from './recurrence.util';
import { UserEntity } from '../../user/user.entity';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { RecurringExpenseEntity } from '../entities/recurring-expense.entity';
import { readBigint, toRial } from './money.util';

function toUserSummary(user?: UserEntity) {
  if (!user) return undefined;

  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    profilePicture: user.profilePicture ?? null,
  };
}

export function toRequestView(request: PaymentRequestEntity) {
  return {
    id: request.id,
    title: request.title,
    description: request.description,
    amountMinor: readBigint(request.amountMinor),
    currency: request.currency,
    accountName: request.accountName,
    link: request.link,
    accountNumber: request.accountNumber,
    official: request.official,
    status: request.status,
    paidAt: request.paidAt,
    created_at: request.created_at,
    requester: toUserSummary(request.requester),
    // The recurring expense and the cycle this was raised for, if any.
    recurring: request.recurringSource
      ? {
          id: request.recurringSource.id,
          title: request.recurringSource.title,
          // Missing for a payment of its own, outside the cycles.
          dueDate: request.coversCycle ? request.dueDate : undefined,
        }
      : undefined,
  };
}

export function toRecurringView(
  schedule: RecurringExpenseEntity,
  pending?: PendingRequest,
) {
  const amountMinor = readBigint(schedule.amountMinor);

  return {
    id: schedule.id,
    title: schedule.title,
    amountMinor,
    currency: schedule.currency,
    amountRial: toRial(amountMinor, schedule.currency),
    cycle: schedule.cycle,
    cycleDays: schedule.cycleDays,
    calendar: schedule.calendar,
    startDate: schedule.startDate,
    nextDueDate: schedule.nextDueDate,
    endDate: schedule.endDate,
    reminderDays: schedule.reminderDays,
    leadDays: schedule.leadDays,
    owner: toUserSummary(schedule.owner),
    description: schedule.description,
    active: schedule.active,
    due: isDue(schedule) || Boolean(pending && schedule.active),
    pending,
  };
}
