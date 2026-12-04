import { Badge, BadgeTone } from '@/ui/atoms/ui.badge';
import { PaymentRequestStatus } from './finance.types';

const META: Record<PaymentRequestStatus, { label: string; tone: BadgeTone }> = {
  [PaymentRequestStatus.APPROVED]: { label: 'آماده پرداخت', tone: 'info' },
  [PaymentRequestStatus.PAID]: { label: 'پرداخت‌شده', tone: 'success' },
  [PaymentRequestStatus.CANCELLED]: { label: 'حذف‌شده', tone: 'muted' },
};

export function StatusBadge({ status }: { status: PaymentRequestStatus }) {
  return (
    <Badge tone={META[status].tone} size="sm" className="whitespace-nowrap">
      {META[status].label}
    </Badge>
  );
}
