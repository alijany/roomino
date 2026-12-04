'use client';

import { TransactionForm } from '@/app/admin/cashbook/cashbook.component.transaction-form';
import { useLinkCashTransaction, usePaymentRequest } from '@/app/admin/finance/finance.api';
import { Currency } from '@/app/admin/finance/finance.types';
import { PayableDetails } from '@/app/admin/finance/queue/queue.component.view';
import { toast } from 'react-toastify';

/** Paying is recording a ledger entry against the request; there may be several. */
export function PayRequest({
  requestId,
  onClose,
  onPaid,
}: {
  requestId: number;
  onClose: () => void;
  onPaid: () => void;
}) {
  const { data } = usePaymentRequest(requestId);
  const link = useLinkCashTransaction();

  if (!data) return null;

  // A foreign amount is not what leaves the rial account.
  const total = data.currency === Currency.IRR ? Number(data.amountMinor) : 0;
  const paid = (data.transactions ?? []).reduce((sum, t) => sum + t.amount, 0);
  const due = total ? Math.max(total - paid, 0) : undefined;

  return (
    <TransactionForm
      isOpen
      onClose={onClose}
      prefill={{
        amount: due || undefined,
        description: data.title.slice(0, 500),
        payeeName: data.accountName?.slice(0, 200) || undefined,
        accountNumber: data.accountNumber?.slice(0, 34) || undefined,
        official: data.official || undefined,
        request: <PayableDetails request={data} />,
        settle: { due },
      }}
      onSaved={async (cashTransactionId, settles) => {
        if (!cashTransactionId) return;
        try {
          await link.submit({ id: requestId, cashTransactionId, settles: !!settles });
          onPaid();
        } catch (error) {
          toast.error((error as Error)?.message ?? 'تراکنش ثبت شد، اما به درخواست وصل نشد');
        }
      }}
    />
  );
}
