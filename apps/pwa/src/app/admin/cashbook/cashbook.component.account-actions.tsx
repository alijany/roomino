'use client';

import { IconArrowDownLeft, IconArrowUpRight, IconArrowsExchange } from '@tabler/icons-react';
import { useState } from 'react';
import { CashKind } from './cashbook.types';
import { TransactionForm } from './cashbook.component.transaction-form';

const ACTIONS: { kind: CashKind; label: string; Icon: typeof IconArrowsExchange; tone: string }[] = [
  { kind: 'in', label: 'دریافت', Icon: IconArrowDownLeft, tone: 'text-emerald-600 hover:bg-emerald-50' },
  { kind: 'out', label: 'پرداخت', Icon: IconArrowUpRight, tone: 'text-rose-600 hover:bg-rose-50' },
  { kind: 'transfer', label: 'انتقال', Icon: IconArrowsExchange, tone: 'text-sky-700 hover:bg-sky-50' },
];

/** Receive, pay and transfer buttons that start on the given account. */
export function AccountActions({ accountId, onSaved }: { accountId: number; onSaved: () => void }) {
  const [kind, setKind] = useState<CashKind | null>(null);

  return (
    <>
      {ACTIONS.map(({ kind: value, label, Icon, tone }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          title={label}
          onClick={() => setKind(value)}
          className={`inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white transition ${tone}`}
        >
          <Icon className="size-4" />
        </button>
      ))}
      <TransactionForm
        isOpen={!!kind}
        initialKind={kind ?? 'out'}
        initialAccountId={accountId}
        onClose={() => setKind(null)}
        onSaved={onSaved}
      />
    </>
  );
}
