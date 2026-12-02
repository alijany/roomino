'use client';

import { StatusBadge } from '@/app/dashboard/finance/finance.component.status-badge';
import { PaymentRequest } from '@/app/dashboard/finance/finance.types';
import { formatJalali, formatRequestAmount } from '@/app/dashboard/finance/finance.util';
import { formatMoney } from '@/libs/format/format.util';
import { Button, Modal } from '@/ui/atoms';
import { Table, TableColumn } from '@/ui/molecules';
import { IconFileTypePdf, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { canBePaid, canChange, paidOn } from './queue.component.table';

/** What a payable says: its files first, then the note and the figures. */
export function PayableDetails({ request, showPayments = true }: { request: PaymentRequest; showPayments?: boolean }) {
  const images = request.files?.filter((f) => f.mimeType.startsWith('image/')) ?? [];
  const others = request.files?.filter((f) => !f.mimeType.startsWith('image/')) ?? [];
  const [shown, setShown] = useState(0);
  const image = images[shown];

  const amount = Number(request.amountMinor);
  const paid = (request.transactions ?? []).reduce((sum, t) => sum + t.amount, 0);
  const completed = paidOn(request);

  const facts = [
    ['ثبت‌کننده', request.requester?.name || '—'],
    ...(request.official ? [['نوع', 'رسمی']] : []),
    ['تاریخ ایجاد', formatJalali(request.created_at)],
    ...(completed ? [['تاریخ تکمیل پرداخت', formatJalali(completed)]] : []),
  ];
  const account = [
    ...(request.payeeAccountHolder ? [['نام حساب', request.payeeAccountHolder]] : []),
    ...(request.payeeAccountDetails ? [['شماره حساب', request.payeeAccountDetails]] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-2xl bg-slate-50 p-4">
        <div>
          <div className="text-xs text-slate-500">مبلغ</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-800">
            {amount ? formatRequestAmount(request) : 'نامشخص'}
          </div>
        </div>
        {paid > 0 && (
          <div className="text-sm">
            <span className="text-slate-500">پرداخت‌شده: </span>
            <span className="font-semibold tabular-nums text-emerald-600">{formatMoney(paid)}</span>
          </div>
        )}
      </div>

      {account.length > 0 && (
        <dl className="space-y-2 rounded-2xl border border-slate-200 p-4 text-sm">
          {account.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-2">
              <dt className="text-slate-500">{label}</dt>
              <dd className="select-all break-all font-semibold text-slate-800" dir="auto">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {request.description && (
        <div className="text-sm">
          <div className="mb-1 text-xs text-slate-500">توضیحات</div>
          <p className="whitespace-pre-line leading-7 text-slate-700">{request.description}</p>
        </div>
      )}

      {image && (
        <div className="space-y-2">
          <a href={image.url} target="_blank" rel="noreferrer" title="باز کردن در اندازه اصلی">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt={request.title}
              className="max-h-[45vh] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
            />
          </a>
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((file, i) => (
                <button key={file.id} type="button" onClick={() => setShown(i)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={file.url}
                    alt=""
                    className={`size-14 rounded-lg border-2 object-cover ${
                      i === shown ? 'border-brand-600' : 'border-slate-200'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {others.map((file, i) => (
        <a
          key={file.id}
          href={file.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-xl border border-slate-100 p-3 text-sm text-slate-700"
        >
          <IconFileTypePdf className="size-5 text-rose-500" />
          فایل PDF {others.length > 1 ? (i + 1).toLocaleString('fa-IR') : ''}
        </a>
      ))}

      {showPayments && !!request.transactions?.length && (
        <div className="rounded-xl bg-slate-50 p-3 text-sm">
          <div className="mb-1 font-medium text-slate-700">پرداخت‌ها</div>
          {request.transactions.map((t) => (
            <div key={t.id} className="flex justify-between py-1 text-slate-500">
              <span className="tabular-nums">{formatJalali(t.date)}</span>
              <span className="tabular-nums">{formatMoney(t.amount)}</span>
            </div>
          ))}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-1 font-medium text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Paid = NonNullable<PaymentRequest['transactions']>[number];

const TRANSACTION_COLUMNS: TableColumn<Paid>[] = [
  {
    key: 'date',
    header: 'تاریخ',
    render: (t) => <span className="tabular-nums">{formatJalali(t.date)}</span>,
  },
  { key: 'account', header: 'حساب', render: (t) => t.account ?? '—' },
  { key: 'category', header: 'سرفصل', render: (t) => t.category ?? '—' },
  {
    key: 'counterparty',
    header: 'طرف حساب',
    render: (t) => t.counterparty ?? '—',
  },
  {
    key: 'reference',
    header: 'پیگیری',
    render: (t) => <span dir="ltr">{t.reference ?? '—'}</span>,
  },
  {
    key: 'amount',
    header: 'مبلغ',
    render: (t) => <span className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(t.amount)}</span>,
  },
];

/** A payable at a glance, its picture first — the bill is usually read off it. */
export function PayableView({
  request,
  onClose,
  onEdit,
  onRemove,
  onPay,
}: {
  request: PaymentRequest;
  onClose: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onPay: () => void;
}) {
  const [tab, setTab] = useState<'details' | 'transactions'>('details');
  const transactions = request.transactions ?? [];

  return (
    <Modal isOpen onClose={onClose} className="bg-white lg:min-w-[760px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate text-lg font-bold text-slate-800">{request.title}</h3>
            {/* Ready-to-pay ones need no badge: the pay button says it. */}
            {!canBePaid(request) && <StatusBadge status={request.status} />}
          </div>
          <Button variant="outline" className="!px-2" onClick={onClose} aria-label="بستن">
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['details', 'جزئیات'],
                ['transactions', `تراکنش‌ها (${transactions.length.toLocaleString('fa-IR')})`],
              ] as const
            ).map(([value, text]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  tab === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          {tab === 'details' ? (
            <PayableDetails request={request} showPayments={false} />
          ) : transactions.length ? (
            <Table columns={TRANSACTION_COLUMNS} rows={transactions} rowKey={(row) => row.id} />
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">هنوز تراکنشی ثبت نشده است.</p>
          )}
        </div>

        {/* Anything that can be changed can also still be paid. */}
        {canBePaid(request) && (
          <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-5 py-3">
            <Button className="flex-1" onClick={onPay}>
              پرداخت
            </Button>
            {canChange(request) && (
              <>
                <Button variant="outline" size="sm" onClick={onEdit}>
                  ویرایش
                </Button>
                <Button variant="outline" size="sm" className="text-rose-500" onClick={onRemove}>
                  حذف
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
