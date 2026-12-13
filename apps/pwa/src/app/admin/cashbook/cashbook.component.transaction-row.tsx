'use client';

import { formatMoney } from '@/libs/format/format.util';
import { Badge } from '@/ui/atoms';
import { KIND_LABELS } from './cashbook.constants';
import { CashTransaction } from './cashbook.types';
import { jalaliDate } from './cashbook.util';

/** One transaction as a compact list line. */
export function TransactionRow({
  tx,
  action,
  plain,
}: {
  tx: CashTransaction;
  action?: React.ReactNode;
  /** The amount in the default colour and without a sign, where the list already says which way it moves. */
  plain?: boolean;
}) {
  const sign = plain ? '' : tx.kind === 'in' ? '+' : tx.kind === 'out' ? '−' : '';
  const tone = plain
    ? 'text-slate-800'
    : tx.kind === 'in' ? 'text-emerald-600' : tx.kind === 'out' ? 'text-rose-600' : 'text-slate-600';
  const title =
    tx.kind === 'transfer'
      ? `${tx.account.name} ← ${tx.toAccount?.name ?? ''}`
      : tx.category?.name ?? KIND_LABELS[tx.kind];
  const sub = [tx.counterparty?.name ?? tx.payeeName, tx.description].filter(Boolean).join(' · ');

  return (
    <div className={`flex items-center gap-3 py-2.5 ${tx.voided ? 'opacity-50' : ''}`}>
      <div className="w-20 shrink-0 text-xs tabular-nums text-slate-400">{jalaliDate(tx.date)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-slate-800">{title}</span>
          {!tx.official && <Badge tone="warning">غیررسمی</Badge>}
          {tx.voided && <Badge tone="muted">باطل‌شده</Badge>}
          {tx.tags.map((tag) => (
            <Badge key={tag.id} tone="neutral">
              {tag.name}
            </Badge>
          ))}
        </div>
        <div className="truncate text-xs text-slate-400">
          {tx.kind !== 'transfer' && `${tx.account.name}${sub ? ' · ' : ''}`}
          {sub}
        </div>
      </div>
      <div className={`shrink-0 text-sm font-semibold tabular-nums ${tone}`}>
        {sign}
        {formatMoney(tx.amount, { withUnit: false })}
      </div>
      {action}
    </div>
  );
}
