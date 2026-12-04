'use client';

import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import { IconArrowRight, IconChevronLeft, IconChevronRight, IconCopy, IconPencil, IconUser } from '@tabler/icons-react';
import { addMonths, endOfMonth, format as formatJalali, startOfMonth } from 'date-fns-jalali';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { toast } from 'react-toastify';
import { useCashMeta, useCashTransactions } from '../../cashbook.api';
import { CounterpartyFormModal } from '../../cashbook.component.counterparty-form';
import { jalaliDate, toApiDate } from '../../cashbook.util';

const PAGE_SIZE = 50;

function Info({ label, value, copy }: { label: string; value?: string | null; copy?: boolean }): ReactNode {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="flex items-center gap-2">
        <span dir="ltr" className="font-medium tabular-nums text-slate-800">
          {value}
        </span>
        {copy && (
          <button
            type="button"
            aria-label="کپی"
            title="کپی"
            className="text-slate-400 hover:text-slate-700"
            onClick={() => navigator.clipboard?.writeText(value).then(() => toast.success('کپی شد'))}
          >
            <IconCopy className="size-4" />
          </button>
        )}
      </span>
    </div>
  );
}

export default function CashbookCounterpartyPage() {
  const { id } = useParams<{ id: string }>();
  const counterpartyId = Number(id);
  const meta = useCashMeta();
  const counterparty = meta.data?.counterparties.find((c) => c.id === counterpartyId);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<'all' | 'month' | 'range'>('all');
  const [month, setMonth] = useState(() => new Date());
  const [rangeFrom, setRangeFrom] = useState(() => startOfMonth(new Date()));
  const [rangeTo, setRangeTo] = useState(() => endOfMonth(new Date()));
  const goToMonth = (next: Date) => {
    setMonth(next);
    setRangeFrom(startOfMonth(next));
    setRangeTo(endOfMonth(next));
  };
  const pickFrom = (date: Date) => {
    setRangeFrom(date);
    if (date > rangeTo) setRangeTo(date);
  };
  const pickTo = (date: Date) => {
    setRangeTo(date);
    if (date < rangeFrom) setRangeFrom(date);
  };
  const list = useCashTransactions({
    counterpartyId,
    limit: PAGE_SIZE,
    page: 0,
    // «همه» sends no dates at all.
    from: mode === 'all' ? undefined : toApiDate(mode === 'month' ? startOfMonth(month) : rangeFrom),
    to: mode === 'all' ? undefined : toApiDate(mode === 'month' ? endOfMonth(month) : rangeTo),
  });

  const summary = list.data?.summary;
  const total = list.data?.meta.total ?? 0;

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookCounterparties.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconUser className="size-6" />}
            title={
              <span className="inline-flex items-center gap-2">
                {counterparty?.name ?? 'طرف‌حساب'}
                {counterparty && (
                  <button
                    type="button"
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label="ویرایش"
                    title="ویرایش"
                    onClick={() => setEditing(true)}
                  >
                    <IconPencil className="size-4" />
                  </button>
                )}
              </span>
            }
            subtitle={counterparty ? (counterparty.official ? 'رسمی' : 'غیررسمی') : undefined}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                  {([['all', 'همه'], ['month', 'ماهانه'], ['range', 'بازه دلخواه']] as const).map(([value, text]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setMode(value);
                        if (value === 'month') goToMonth(month);
                      }}
                      className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                        mode === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
                {mode === 'all' ? null : mode === 'month' ? (
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" className="!px-2" aria-label="ماه قبل" onClick={() => goToMonth(addMonths(month, -1))}>
                      <IconChevronRight className="size-4" />
                    </Button>
                    <span className="min-w-28 text-center text-sm font-semibold text-slate-700">{formatJalali(month, 'LLLL yyyy')}</span>
                    <Button variant="outline" size="sm" className="!px-2" aria-label="ماه بعد" onClick={() => goToMonth(addMonths(month, 1))}>
                      <IconChevronLeft className="size-4" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <DatePickerField label="از تاریخ" value={rangeFrom} onSelect={pickFrom} />
                    <DatePickerField label="تا تاریخ" value={rangeTo} onSelect={pickTo} />
                  </>
                )}
                <Link href={RouteItems.cashbookCounterparties.href}>
                  <Button variant="outline" size="sm" className="!px-2" aria-label="بازگشت" title="بازگشت">
                    <IconArrowRight className="size-4" />
                  </Button>
                </Link>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">جمع پرداختی</div>
              <div className="mt-1 truncate text-lg font-bold text-rose-600">{formatMoney(summary?.out ?? 0)}</div>
            </div>
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">جمع دریافتی</div>
              <div className="mt-1 truncate text-lg font-bold text-emerald-600">{formatMoney(summary?.in ?? 0)}</div>
            </div>
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">تعداد تراکنش</div>
              <div className="mt-1 text-lg font-bold text-slate-800">{total.toLocaleString('fa-IR')}</div>
            </div>
          </div>

          {counterparty && (counterparty.accountNumber || counterparty.insuranceWorkshopCode || counterparty.bankName || counterparty.accountHolder || counterparty.phone || counterparty.nationalId || counterparty.notes) && (
            <div className="ui-surface divide-y divide-slate-100">
              <Info label="شماره حساب" value={counterparty.accountNumber} copy />
              <Info label="کد کارگاهی بیمه" value={counterparty.insuranceWorkshopCode} copy />
              <Info label="بانک" value={counterparty.bankName} />
              <Info label="صاحب حساب" value={counterparty.accountHolder} />
              <Info label="تلفن" value={counterparty.phone} copy />
              <Info label="کد ملی / شناسهٔ ملی" value={counterparty.nationalId} />
              {counterparty.notes && <div className="px-4 py-3 text-sm text-slate-600">{counterparty.notes}</div>}
            </div>
          )}

          <Panel className="grow gap-3 overflow-hidden">
            <div className="overflow-auto">
              <DataView
                data={list.data}
                error={list.error}
                isLoading={list.isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage={mode === 'all' ? 'تراکنشی با این طرف‌حساب ثبت نشده است.' : 'در این بازه تراکنشی با این طرف‌حساب ثبت نشده است.'}
                onRetry={list.refresh}
              >
                <Table
                  rows={list.data?.items ?? []}
                  rowKey={(t) => t.id}
                  columns={[
                    { key: 'date', header: 'تاریخ', render: (t) => <span className="tabular-nums">{jalaliDate(t.date)}</span> },
                    {
                      key: 'amount',
                      header: 'مبلغ (تومان)',
                      render: (t) => (
                        <span dir="ltr" className={`font-semibold tabular-nums ${t.kind === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatMoney(t.amount, { withUnit: false })}
                        </span>
                      ),
                    },
                    { key: 'category', header: 'سرفصل', render: (t) => t.category?.name ?? '—' },
                    { key: 'account', header: 'حساب', render: (t) => t.account.name },
                    {
                      key: 'description',
                      header: 'شرح',
                      render: (t) => (
                        <span className="line-clamp-1 max-w-72 text-slate-600" title={t.description ?? ''}>
                          {t.voided ? <Badge tone="danger">باطل</Badge> : t.description || '—'}
                        </span>
                      ),
                    },
                  ]}
                />
              </DataView>
              {total > PAGE_SIZE && (
                <p className="px-2 pt-3 text-center text-xs text-slate-400">
                  {PAGE_SIZE.toLocaleString('fa-IR')} تراکنش آخر از {total.toLocaleString('fa-IR')} نمایش داده شد.
                </p>
              )}
            </div>
          </Panel>
        </div>

        <CounterpartyFormModal counterparty={editing ? counterparty ?? null : null} canSeeUnofficial={!!meta.data?.canSeeUnofficial} onClose={() => setEditing(false)} onSaved={meta.refresh} />
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
