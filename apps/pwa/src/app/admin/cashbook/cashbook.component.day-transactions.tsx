'use client';

import { formatMoney } from '@/libs/format/format.util';
import { Button, Input, Modal } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { IconChevronDown, IconFileSpreadsheet, IconSearch, IconX } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { downloadFile } from '../financial/financial.util';
import { reviewCash, useCashTransactionLines, useCashTransactions } from './cashbook.api';
import { ReviewButtons } from './cashbook.component.review';
import { TransactionDetails } from './cashbook.component.transaction-details';
import { TransactionForm } from './cashbook.component.transaction-form';
import { TransactionRow } from './cashbook.component.transaction-row';
import { CashTransaction } from './cashbook.types';
import { jalaliDate } from './cashbook.util';

export type DaySide = 'in' | 'out';

type Status = 'checked' | 'mismatch' | null;

/** One transaction; opens to its details, and for a batch to the payments inside it. */
function DayRow({
  tx,
  onReviewed,
  onOpen,
}: {
  tx: CashTransaction;
  onReviewed: () => void;
  onOpen: (tx: CashTransaction) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lines = useCashTransactionLines(open && tx.fromTasmino ? tx.id : null);

  const mark = async (target: 'transactions' | 'transaction-lines', id: number, status: Status, after: () => void) => {
    setBusy(true);
    try {
      await reviewCash(target, id, status);
      after();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    } finally {
      setBusy(false);
    }
  };

  const items = lines.data?.items ?? [];
  const checkedLines = items.filter((l) => l.review?.status === 'checked').length;
  const detail = [
    tx.counterparty?.name ?? tx.payeeName,
    tx.reference && `شماره پیگیری ${tx.reference}`,
    tx.accountNumber,
    tx.createdBy?.name && `ثبت: ${tx.createdBy.name}`,
  ].filter(Boolean);

  return (
    <div className={tx.review?.status === 'mismatch' ? 'bg-rose-50/50' : tx.review?.status === 'checked' ? 'bg-emerald-50/40' : undefined}>
      <div className="flex items-center gap-2">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-start" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <IconChevronDown className={`size-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
          <div className="min-w-0 flex-1">
            <TransactionRow tx={tx} noSign />
          </div>
        </button>
        <ReviewButtons
          review={tx.review}
          disabled={busy}
          onChange={(status) => mark('transactions', tx.id, status, onReviewed)}
        />
      </div>

      {open && (
        <div className="mb-3 ms-6 space-y-2 rounded-xl border border-slate-100 bg-white p-3 text-sm">
          {tx.description && <p className="text-slate-700">{tx.description}</p>}
          {detail.length > 0 && <p className="text-xs text-slate-400">{detail.join(' · ')}</p>}

          {tx.fromTasmino && (
            <div className="rounded-lg border border-slate-100">
              <div className="border-b border-slate-100 px-3 py-1.5 text-xs text-slate-400">
                {lines.isLoading
                  ? 'در حال بارگذاری…'
                  : `پرداخت‌های این ردیف · ${checkedLines.toLocaleString('fa-IR')} از ${items.length.toLocaleString('fa-IR')} تیک خورده`}
              </div>
              <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {items.map((line) => (
                  <li
                    key={line.id}
                    className={`flex items-center gap-3 px-3 py-2 ${
                      line.review?.status === 'mismatch' ? 'bg-rose-50/50' : line.review?.status === 'checked' ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-slate-700" title={line.payee ?? ''}>
                        {line.payee || '—'}
                      </div>
                      {line.note && <div className="truncate text-xs text-slate-400">{line.note}</div>}
                    </div>
                    <span dir="ltr" className="shrink-0 font-semibold tabular-nums text-slate-800">
                      {formatMoney(line.amount, { withUnit: false })}
                    </span>
                    <ReviewButtons
                      review={line.review}
                      disabled={busy}
                      onChange={(status) => mark('transaction-lines', line.id, status, lines.refresh)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Button variant="outline" size="sm" onClick={() => onOpen(tx)}>
            جزئیات کامل
          </Button>
        </div>
      )}
    </div>
  );
}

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

  const [text, setText] = useState('');
  const [exporting, setExporting] = useState(false);

  const exportDay = async () => {
    if (!day) return;
    setExporting(true);
    try {
      await downloadFile(
        `/admin/cashbook/accounts/${accountId}/export?from=${day.date}&to=${day.date}&side=${day.side}`,
        `${day.side === 'in' ? 'ورودی' : 'خروجی'}-${day.date}.xlsx`,
      );
    } catch (error) {
      toast.error((error as Error)?.message ?? 'دریافت فایل ناموفق بود');
    } finally {
      setExporting(false);
    }
  };

  const ofDay = useMemo(
    () =>
      (list.data?.items ?? []).filter((tx) =>
        day?.side === 'in'
          ? (tx.kind === 'in' && tx.account.id === accountId) || (tx.kind === 'transfer' && tx.toAccount?.id === accountId)
          : (tx.kind === 'out' || tx.kind === 'transfer') && tx.account.id === accountId,
      ),
    [list.data, day?.side, accountId],
  );

  // Matches what a row shows: the heading, who, the note, the reference, the amount.
  const rows = useMemo(() => {
    const term = text.trim();
    if (!term) return ofDay;
    return ofDay.filter((tx) =>
      [tx.category?.name, tx.counterparty?.name, tx.payeeName, tx.description, tx.reference, tx.account.name, String(tx.amount), String(tx.amount / 10)].some(
        (value) => value?.includes(term),
      ),
    );
  }, [ofDay, text]);

  return (
    <>
      <Modal isOpen={!!day && !viewing && !editing} onClose={() => { setText(''); onClose(); }} className="bg-white lg:min-w-[860px]">
        <div className="flex h-[85vh] min-h-0 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                {day?.side === 'in' ? 'ورودی' : 'خروجی'} · {day ? jalaliDate(day.date) : ''}
              </h3>
              {ofDay.length > 0 && (
                <p className="mt-0.5 text-xs text-slate-400">
                  {ofDay.filter((tx) => tx.review?.status === 'checked').length.toLocaleString('fa-IR')} از {ofDay.length.toLocaleString('fa-IR')} بررسی شده
                  {ofDay.some((tx) => tx.review?.status === 'mismatch') && ' · مغایرت دارد'}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="gap-2" disabled={exporting || !rows.length} onClick={exportDay}>
                <IconFileSpreadsheet className="size-5" />
                خروجی اکسل
              </Button>
              <Button variant="outline" className="!px-2" onClick={() => { setText(''); onClose(); }} aria-label="بستن">
                <IconX className="size-5" />
              </Button>
            </div>
          </div>
          <div className="shrink-0 border-b border-slate-100 px-5 py-3">
            <Input
              icon={<IconSearch className="size-4 text-slate-400" />}
              placeholder="جستجو در عنوان، نام، توضیح، شماره پیگیری و مبلغ"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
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
                  <DayRow key={tx.id} tx={tx} onReviewed={list.refresh} onOpen={setViewing} />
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
