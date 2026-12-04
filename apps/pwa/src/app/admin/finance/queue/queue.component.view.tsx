'use client';

import { StatusBadge } from '@/app/admin/finance/finance.component.status-badge';
import { useRecurringExpense } from '@/app/admin/finance/finance.api';
import { BILLING_CALENDAR_LABELS, RECURRENCE_CYCLE_LABELS } from '@/app/admin/finance/finance.constants';
import { Currency, PaymentRequest, PaymentRequestStatus, RecurrenceCycle } from '@/app/admin/finance/finance.types';
import { formatJalali, formatRequestAmount } from '@/app/admin/finance/finance.util';
import { formatForeign, formatMoney } from '@/libs/format/format.util';
import { Button, Modal } from '@/ui/atoms';
import { DataView, Table, TableColumn } from '@/ui/molecules';
import {
  IconCheck,
  IconChevronDown,
  IconCreditCard,
  IconExternalLink,
  IconFileTypePdf,
  IconHash,
  IconId,
  IconPencil,
  IconReceipt,
  IconRepeat,
  IconTrash,
  IconUser,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';
import { canBePaid, canChange, paidOn } from './queue.component.table';

/** The recurring expense behind a payable: closed until asked for. */
function RecurringPanel({ recurring }: { recurring: NonNullable<PaymentRequest['recurring']> }) {
  const [open, setOpen] = useState(false);
  // Fetched on first opening only.
  const { data, error, isLoading, refresh } = useRecurringExpense(open ? recurring.id : null);

  return (
    <div className="rounded-2xl border border-slate-200 text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full flex-wrap items-center gap-2 rounded-2xl p-4 text-right hover:bg-slate-50"
      >
        <IconRepeat className="size-4 text-brand-600" />
        <span className="text-slate-500">هزینه دوره‌ای:</span>
        <span className="font-semibold text-slate-800">{recurring.title}</span>
        <span className="mr-auto text-xs text-slate-500">
          {recurring.dueDate ? `سررسید ${formatJalali(recurring.dueDate)}` : 'پرداخت جداگانه'}
        </span>
        <IconChevronDown className={`size-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-slate-100 p-4">
          <DataView data={data} error={error} isLoading={isLoading} onRetry={refresh}>
            {data && (
              <div className="space-y-3">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  {[
                    [
                      'مبلغ هر دوره',
                      data.currency === Currency.IRR
                        ? formatMoney(data.amountRial ?? data.amountMinor)
                        : formatForeign(data.amountMinor, data.currency),
                    ],
                    [
                      'دوره تکرار',
                      data.cycle === RecurrenceCycle.CUSTOM_DAYS && data.cycleDays
                        ? `هر ${data.cycleDays.toLocaleString('fa-IR')} روز`
                        : `${RECURRENCE_CYCLE_LABELS[data.cycle]} (${BILLING_CALENDAR_LABELS[data.calendar]})`,
                    ],
                    ['سررسید بعدی', formatJalali(data.nextDueDate)],
                    ['تاریخ شروع', data.startDate ? formatJalali(data.startDate) : '—'],
                    ['مسئول', data.owner?.name || '—'],
                    ['وضعیت', data.active ? 'فعال' : 'غیرفعال'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-slate-500">{label}</dt>
                      <dd className="mt-1 font-medium text-slate-800">{value}</dd>
                    </div>
                  ))}
                </dl>
                {data.description && (
                  <div>
                    <div className="text-xs text-slate-500">توضیحات</div>
                    <p className="mt-1 whitespace-pre-line leading-7 text-slate-700">{data.description}</p>
                  </div>
                )}
                <Link href={`/admin/finance/recurring?id=${recurring.id}`} className="inline-block text-brand-700">
                  رفتن به هزینه دوره‌ای
                </Link>
              </div>
            )}
          </DataView>
        </div>
      )}
    </div>
  );
}

function linkHost(link: string) {
  try {
    return new URL(link).hostname;
  } catch {
    return link;
  }
}

/** What a payable says: its files first, then the note and the figures. */
export function PayableDetails({
  request,
  showPayments = true,
  smallImages = false,
}: {
  request: PaymentRequest;
  showPayments?: boolean;
  /** For whoever uploaded them: thumbnails are enough. Finance reads the bill off the picture. */
  smallImages?: boolean;
}) {
  const images = request.files?.filter((f) => f.mimeType.startsWith('image/')) ?? [];
  const others = request.files?.filter((f) => !f.mimeType.startsWith('image/')) ?? [];
  const [shown, setShown] = useState(0);
  const image = images[shown];

  const amount = Number(request.amountMinor);
  const paid = (request.transactions ?? []).reduce((sum, t) => sum + t.amount, 0);
  const completed = paidOn(request);

  const payments = showPayments ? request.transactions ?? [] : [];
  // Not said twice: a payment below that went to this very account shows it.
  const shownBelow = !!request.accountNumber && payments.some((t) => t.accountNumber === request.accountNumber);
  const account = shownBelow
    ? []
    : [
        ...(request.accountName ? [['نام حساب', request.accountName]] : []),
        ...(request.accountNumber ? [['شماره حساب', request.accountNumber]] : []),
      ];
  const done = request.status === PaymentRequestStatus.PAID;
  // Whoever raised it knows that; Finance wants to see who asked.
  const facts = [
    ...account,
    ...(smallImages ? [] : [['ثبت‌کننده', request.requester?.name || '—']]),
    ...(request.official ? [['نوع', 'رسمی']] : []),
    ['تاریخ ایجاد', formatJalali(request.created_at)],
    ...(completed ? [['تاریخ تکمیل پرداخت', formatJalali(completed)]] : []),
  ];
  const waiting = request.status === PaymentRequestStatus.APPROVED;

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl bg-gradient-to-b to-white px-4 py-5 text-center ${
          done ? 'from-emerald-50' : waiting ? 'from-amber-50' : 'from-slate-100'
        }`}
      >
        <div className={`text-xs font-medium ${waiting ? 'text-amber-600' : 'text-slate-500'}`}>
          {done ? 'پرداخت شد' : waiting ? 'در انتظار پرداخت' : 'مبلغ'}
        </div>
        <div className={`mt-1 text-3xl font-bold tabular-nums ${done ? 'text-emerald-700' : 'text-slate-800'}`}>
          {amount ? formatRequestAmount(request) : 'نامشخص'}
        </div>
        {/* Only when it says something the amount above does not. */}
        {paid > 0 && paid !== amount && (
          <div className="mt-2 text-sm">
            <span className="text-slate-500">پرداخت‌شده: </span>
            <span className="font-semibold tabular-nums text-emerald-600">{formatMoney(paid)}</span>
          </div>
        )}
      </div>

      {request.link && (
        <a
          href={request.link}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700"
        >
          <IconExternalLink className="size-5 shrink-0" />
          <span className="font-semibold">باز کردن لینک پرداخت</span>
          {/* Where it really goes, so a look-alike address stands out. */}
          <bdi dir="ltr" className="mr-auto min-w-0 truncate text-slate-500">
            {linkHost(request.link)}
          </bdi>
        </a>
      )}

      {request.recurring && <RecurringPanel recurring={request.recurring} />}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-sm [&>*:last-child:nth-child(odd)]:col-span-2">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0 bg-white px-4 py-3">
            <dt className="text-xs text-slate-400">{label}</dt>
            <dd className="mt-1 select-all break-all font-medium text-slate-800">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>

      {request.description && (
        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm">
          <div className="mb-1 text-xs text-slate-400">توضیحات</div>
          <p className="whitespace-pre-line leading-7 text-slate-700">{request.description}</p>
        </div>
      )}

      {smallImages &&
        images.map((file, i) => (
          <a
            key={file.id}
            href={file.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-slate-200 p-2.5 text-sm hover:bg-slate-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={file.url} alt="" className="size-12 shrink-0 rounded-lg border border-slate-100 object-cover" />
            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
              تصویر درخواست {images.length > 1 ? (i + 1).toLocaleString('fa-IR') : ''}
            </span>
            <span className="shrink-0 px-2 text-brand-700">مشاهده</span>
          </a>
        ))}

      {!smallImages && image && (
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

      {payments.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-slate-500">پرداخت‌ها</div>
          {payments.map((t) => (
            <div key={t.id} className="overflow-hidden rounded-2xl border border-slate-200 text-sm">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-2 text-slate-600">
                  <span className="flex size-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <IconCheck className="size-4" />
                  </span>
                  <span className="tabular-nums">{formatJalali(t.date)}</span>
                </div>
                <span className="font-bold tabular-nums text-slate-800">{formatMoney(t.amount)}</span>
              </div>
              {(t.counterparty || t.accountNumber || t.nationalId || t.reference) && (
                // The same two columns Finance reads a transaction in.
                <dl className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 [&>*:last-child:nth-child(odd)]:col-span-2">
                  {(
                    [
                      ['طرف حساب', t.counterparty, IconUser],
                      ['شماره حساب', t.accountNumber, IconCreditCard],
                      ['کد / شناسه ملی', t.nationalId, IconId],
                      ['شمارهٔ پیگیری / فاکتور', t.reference, IconHash],
                    ] as const
                  ).map(
                    ([label, value, Icon]) =>
                      value && (
                        <div key={label} className="min-w-0 bg-white px-4 py-2.5">
                          <dt className="flex items-center gap-1.5 text-xs text-slate-400">
                            <Icon className="size-3.5" />
                            {label}
                          </dt>
                          <dd className="mt-1 select-all break-all font-medium text-slate-800">
                            <bdi>{value}</bdi>
                          </dd>
                        </div>
                      )
                  )}
                </dl>
              )}
              {t.description && (
                <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5">
                  <div className="text-xs text-slate-400">شرح</div>
                  <p className="mt-1 whitespace-pre-wrap leading-7 text-slate-700">{t.description}</p>
                </div>
              )}
              {!!t.files?.length && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-2.5">
                  {t.files.map(
                    (file, i) =>
                      file.url && (
                        <a
                          key={file.id}
                          href={file.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 font-medium text-brand-700"
                        >
                          <IconReceipt className="size-4" />
                          فیش پرداخت {t.files!.length > 1 ? (i + 1).toLocaleString('fa-IR') : ''}
                        </a>
                      )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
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
  { key: 'createdBy', header: 'ثبت‌کننده', render: (t) => t.createdBy ?? '—' },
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
  /** Absent for the requester, who also gets no ledger tab. */
  onPay?: () => void;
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
          <div className={onPay ? 'grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1' : 'hidden'}>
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
            <PayableDetails request={request} showPayments={!onPay} smallImages={!onPay} />
          ) : transactions.length ? (
            <Table columns={TRANSACTION_COLUMNS} rows={transactions} rowKey={(row) => row.id} />
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">هنوز تراکنشی ثبت نشده است.</p>
          )}
        </div>

        {/* Anything that can be changed can also still be paid. */}
        {(onPay ? canBePaid(request) : canChange(request)) && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
            {onPay && (
              <Button className="flex-1" onClick={onPay}>
                پرداخت
              </Button>
            )}
            {canChange(request) && (
              <>
                <Button
                  variant="outline"
                  size={onPay ? 'sm' : undefined}
                  className={onPay ? '' : 'flex-1 gap-2'}
                  onClick={onEdit}
                >
                  {!onPay && <IconPencil className="size-4" />}
                  ویرایش
                </Button>
                <Button
                  variant="outline"
                  size={onPay ? 'sm' : undefined}
                  className={onPay ? 'text-rose-500' : 'gap-2 text-rose-500'}
                  onClick={onRemove}
                >
                  {!onPay && <IconTrash className="size-4" />}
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
