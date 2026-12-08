'use client';

import { Button, Modal } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { IconX } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useCashTransactions } from './cashbook.api';
import { TransactionDetails } from './cashbook.component.transaction-details';
import { TransactionForm } from './cashbook.component.transaction-form';
import { TransactionRow } from './cashbook.component.transaction-row';
import { CashTransaction } from './cashbook.types';
import { jalaliDate } from './cashbook.util';

export type DaySide = 'in' | 'out';

/** What came into, or went out of, one account on one day. */
export function DayTransactions({
  accountId,
  day,
  onClose,
  onChanged,
}: {
  accountId: number;
  day: { date: string; side: DaySide } | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const list = useCashTransactions(
    day ? { accountIds: [accountId], from: day.date, to: day.date, limit: 200 } : undefined,
  );
  const [viewing, setViewing] = useState<CashTransaction | null>(null);
  const [editing, setEditing] = useState<CashTransaction | null>(null);

  const rows = useMemo(
    () =>
      (list.data?.items ?? []).filter((tx) =>
        day?.side === 'in'
          ? (tx.kind === 'in' && tx.account.id === accountId) || (tx.kind === 'transfer' && tx.toAccount?.id === accountId)
          : (tx.kind === 'out' || tx.kind === 'transfer') && tx.account.id === accountId,
      ),
    [list.data, day?.side, accountId],
  );

  return (
    <>
      <Modal isOpen={!!day && !viewing && !editing} onClose={onClose} className="bg-white lg:min-w-[560px]">
        <div className="flex max-h-[90vh] min-h-0 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
            <h3 className="text-lg font-bold text-slate-800">
              {day?.side === 'in' ? 'ورودی' : 'خروجی'} · {day ? jalaliDate(day.date) : ''}
            </h3>
            <Button variant="outline" className="!px-2" onClick={onClose} aria-label="بستن">
              <IconX className="size-5" />
            </Button>
          </div>
          <div className="min-h-0 grow overflow-y-auto px-5 py-2">
            <DataView
              data={list.data}
              error={list.error}
              isLoading={list.isLoading}
              isEmpty={() => !rows.length}
              emptyMessage="تراکنشی نیست."
              onRetry={list.refresh}
            >
              <div className="divide-y divide-slate-100">
                {rows.map((tx) => (
                  <button key={tx.id} type="button" className="block w-full text-start hover:bg-slate-50" onClick={() => setViewing(tx)}>
                    <TransactionRow tx={tx} />
                  </button>
                ))}
              </div>
            </DataView>
          </div>
        </div>
      </Modal>

      <TransactionDetails
        tx={viewing}
        onClose={() => setViewing(null)}
        onEdit={(tx) => {
          setViewing(null);
          setEditing(tx);
        }}
      />
      <TransactionForm
        isOpen={!!editing}
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          list.refresh();
          onChanged();
        }}
      />
    </>
  );
}
