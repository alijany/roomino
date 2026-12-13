'use client';

import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button, CurrencyInput, Input, Modal } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import {
  IconArrowRight,
  IconBuildingBank,
  IconCheck,
  IconFileSpreadsheet,
  IconPencil,
  IconChevronLeft,
  IconChevronRight,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { addMonths, endOfMonth, format as formatJalali, startOfMonth } from 'date-fns-jalali';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCashAccountDaily,
  useCashMeta,
  useCashTransactions,
  useCreateCashTransaction,
  useReconcileCashAccount,
  useRemoveCashReconciliation,
} from '../../cashbook.api';
import { AccountActions } from '../../cashbook.component.account-actions';
import { downloadFile } from '../../../financial/financial.util';
import { DayTransactions, DaySide } from '../../cashbook.component.day-transactions';
import { DifferenceBadge } from '../../cashbook.component.difference';
import { AccountFormModal } from '../../cashbook.component.account-form';
import { ACCOUNT_TYPE_LABELS } from '../../cashbook.constants';
import { CashDailyRow } from '../../cashbook.types';
import { fromApiDate, jalaliDate, toApiDate } from '../../cashbook.util';

const money = (value: number) => formatMoney(value, { withUnit: false });

/** The closing balance across the month as a thin line. */
function Trend({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${34 - ((v - min) / span) * 30}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="h-16 w-full" aria-hidden>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Check({ row }: { row: CashDailyRow }) {
  const check = row.reconciliation;
  if (!check) return <span className="text-slate-300">—</span>;
  return <DifferenceBadge difference={check.difference} />;
}

export default function CashbookAccountPage() {
  const { id } = useParams<{ id: string }>();
  const accountId = Number(id);
  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [month, setMonth] = useState(new Date());
  const [rangeFrom, setRangeFrom] = useState(() => startOfMonth(new Date()));
  const [rangeTo, setRangeTo] = useState(() => endOfMonth(new Date()));
  const from = toApiDate(mode === 'month' ? startOfMonth(month) : rangeFrom);
  const to = toApiDate(mode === 'month' ? endOfMonth(month) : rangeTo);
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
  const daily = useCashAccountDaily(accountId, from, to);
  const reconcile = useReconcileCashAccount(accountId);
  const remove = useRemoveCashReconciliation(accountId);
  const meta = useCashMeta();
  const [editingAccount, setEditingAccount] = useState(false);
  const fullAccount = meta.data?.accounts.find((a) => a.id === accountId);
  const create = useCreateCashTransaction();

  // Bank fees are booked once a month, from the bank's statement.
  const feeCategory = meta.data?.categories.find((c) => c.code === '241');
  const fees = useCashTransactions(
    feeCategory
      ? { accountIds: [accountId], categoryIds: [feeCategory.id], from, to, limit: 1 }
      : undefined,
  );
  const feeBooked = (fees.data?.items.length ?? 0) > 0;
  const [feeOpen, setFeeOpen] = useState(false);
  const [feeDate, setFeeDate] = useState(new Date());
  const [feeAmount, setFeeAmount] = useState<number | null>(null);

  const [checking, setChecking] = useState<CashDailyRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const [day, setDay] = useState<{ date: string; side: DaySide } | null>(null);
  const [date, setDate] = useState(new Date());
  const [bank, setBank] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const data = daily.data;
  const today = toApiDate(new Date());
  const isCurrent = mode === 'month' && formatJalali(month, 'yyyy-M') === formatJalali(new Date(), 'yyyy-M');
  const headline = useMemo(() => {
    if (!data) return 0;
    return (isCurrent ? data.days.find((d) => d.date === today) : undefined)?.closing ?? data.closing;
  }, [data, isCurrent, today]);

  // Opening this month lands on today rather than on the 1st.
  useEffect(() => {
    if (!isCurrent || !data) return;
    const row = [...document.querySelectorAll<HTMLElement>(`[data-row-key="${today}"]`)].find((el) => el.offsetParent);
    row?.scrollIntoView({ block: 'center' });
  }, [isCurrent, data, today]);

  const totals = useMemo(
    () =>
      (data?.days ?? []).reduce(
        (sum, d) => ({ in: sum.in + d.in + d.transferIn, out: sum.out + d.out + d.transferOut }),
        { in: 0, out: 0 },
      ),
    [data],
  );

  const ledgerOn = (value: Date) => data?.days.find((d) => d.date === toApiDate(value))?.closing;

  const openCheck = (row: CashDailyRow) => {
    setChecking(row);
    setDate(fromApiDate(row.date));
    // Stored in rial, shown in toman by the input.
    setBank(row.reconciliation ? row.reconciliation.bankBalance : null);
    setNote(row.reconciliation?.note ?? '');
  };

  const submit = async () => {
    if (bank === null) return;
    try {
      const result = (await reconcile.submit({
        date: toApiDate(date),
        bankBalance: bank,
        note: note.trim() || undefined,
      })) as { difference: number };
      if (result?.difference === 0) toast.success('موجودی با بانک یکی است');
      else toast.warning(`مغایرت ${money(Math.abs(result?.difference ?? 0))} تومان ثبت شد`);
      setChecking(null);
      daily.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  // Every movement in the range shown, ins and outs together.
  const exportRange = async () => {
    setExporting(true);
    try {
      await downloadFile(
        `/admin/cashbook/accounts/${accountId}/export?from=${from}&to=${to}`,
        `${fullAccount?.name ?? 'حساب'}-${from}-${to}.xlsx`,
      );
    } catch (error) {
      toast.error((error as Error)?.message ?? 'دریافت فایل ناموفق بود');
    } finally {
      setExporting(false);
    }
  };

  // The bank shows what the books say: one click records it as checked.
  const confirmCheck = async (row: CashDailyRow) => {
    try {
      await reconcile.submit({ date: row.date, bankBalance: row.closing });
      toast.success('موجودی تأیید شد');
      daily.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  const dropCheck = async () => {
    const checkId = checking?.reconciliation?.id;
    if (!checkId) return;
    try {
      await remove.submit(checkId);
      toast.success('حذف شد');
      setChecking(null);
      daily.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'حذف انجام نشد');
    }
  };

  const openFee = () => {
    const end = endOfMonth(month);
    setFeeDate(end > new Date() ? new Date() : end);
    setFeeAmount(null);
    setFeeOpen(true);
  };

  const saveFee = async () => {
    if (!feeAmount || !feeCategory) return;
    try {
      await create.submit({
        kind: 'out',
        date: toApiDate(feeDate),
        amount: feeAmount,
        accountId,
        categoryId: feeCategory.id,
        description: `کارمزد بانکی ${formatJalali(month, 'LLLL yyyy')}`,
        official: data?.account.official ?? true,
      });
      toast.success('کارمزد ثبت شد');
      setFeeOpen(false);
      daily.refresh();
      fees.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  const ledger = ledgerOn(date);
  const liveDifference = bank !== null && ledger !== undefined ? bank - ledger : null;
  const account = data?.account;

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookAccounts.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconBuildingBank className="size-6" />}
            title={
              <span className="inline-flex items-center gap-2">
                {account?.name ?? 'حساب'}
                {fullAccount && (
                  <button
                    type="button"
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label="ویرایش حساب"
                    title="ویرایش حساب"
                    onClick={() => setEditingAccount(true)}
                  >
                    <IconPencil className="size-4" />
                  </button>
                )}
              </span>
            }
            subtitle={
              account
                ? [ACCOUNT_TYPE_LABELS[account.type], account.bankName, account.accountNumber].filter(Boolean).join(' · ')
                : undefined
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                  {([['month', 'ماهانه'], ['range', 'بازه دلخواه']] as const).map(([value, text]) => (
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
                {mode === 'month' ? (
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" className="!px-2" aria-label="ماه قبل" onClick={() => goToMonth(addMonths(month, -1))}>
                      <IconChevronRight className="size-4" />
                    </Button>
                    <span className="min-w-28 text-center text-sm font-semibold text-slate-700">
                      {formatJalali(month, 'LLLL yyyy')}
                    </span>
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
                <Button variant="outline" size="sm" className="!px-2" aria-label="خروجی اکسل" title="خروجی اکسل" disabled={exporting} onClick={exportRange}>
                  <IconFileSpreadsheet className="size-4" />
                </Button>
                {account?.active && <AccountActions accountId={accountId} onSaved={daily.refresh} />}
                <Link href={RouteItems.cashbookAccounts.href}>
                  <Button variant="outline" size="sm" className="!px-2" aria-label="بازگشت به حساب‌ها" title="بازگشت به حساب‌ها">
                    <IconArrowRight className="size-4" />
                  </Button>
                </Link>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">{isCurrent ? 'موجودی امروز' : mode === 'month' ? 'موجودی پایان ماه' : 'موجودی پایان بازه'}</div>
              <div dir="ltr" className={`mt-1 truncate text-lg font-bold ${headline < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                {formatMoney(headline)}
              </div>
              <div className="text-brand-600">
                <Trend values={(data?.days ?? []).map((d) => d.closing)} />
              </div>
            </div>
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">آخرین مغایرت‌گیری</div>
              {data?.last ? (
                <>
                  <div className="mt-1 text-lg font-bold text-slate-800">{jalaliDate(data.last.date)}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    {data.last.difference === 0 ? (
                      <Badge tone="success">بدون مغایرت</Badge>
                    ) : (
                      <>
                        <Badge tone="danger">مغایرت</Badge>
                        <span dir="ltr" className="font-semibold tabular-nums text-rose-600">
                          {formatMoney(data.last.difference)}
                        </span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="mt-1 text-sm text-slate-400">هنوز انجام نشده</div>
              )}
            </div>
            <div className="ui-surface p-3 sm:p-4">
              <div className="text-xs text-slate-500 sm:text-sm">گردش این ماه</div>
              <div className="mt-1 flex items-center justify-between text-sm">
                <span className="text-slate-500">ورودی</span>
                <span className="font-semibold text-emerald-600">{formatMoney(totals.in)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-sm">
                <span className="text-slate-500">خروجی</span>
                <span className="font-semibold text-rose-600">{formatMoney(totals.out)}</span>
              </div>
            </div>
          </div>

          {mode === 'month' && !!data && !feeBooked && !!feeCategory && (data.account.type === 'current' || data.account.type === 'savings') && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span>کارمزد بانکی این ماه هنوز ثبت نشده است.</span>
              <Button variant="outline" size="sm" onClick={openFee}>
                ثبت کارمزد
              </Button>
            </div>
          )}

          <Panel className="grow gap-3 overflow-hidden">
            <div className="overflow-auto">
              <DataView
                data={data}
                error={daily.error}
                isLoading={daily.isLoading}
                isEmpty={() => false}
                onRetry={daily.refresh}
              >
                <Table
                  rows={data?.days ?? []}
                  rowKey={(d) => d.date}
                  rowClassName={(d) => (d.date === today ? 'bg-sky-50/60' : d.date > today ? 'opacity-50' : undefined)}
                  columns={[
                    {
                      key: 'date',
                      header: 'تاریخ',
                      render: (d) => (
                        <span className="inline-flex items-center gap-2">
                          <span className={d.count ? 'font-medium text-slate-800' : 'text-slate-400'}>{jalaliDate(d.date)}</span>
                          {d.date === today && <Badge tone="info">امروز</Badge>}
                        </span>
                      ),
                    },
                    {
                      key: 'in',
                      header: 'ورودی',
                      render: (d) =>
                        d.in + d.transferIn ? (
                          <button type="button" className="text-emerald-600 hover:underline" onClick={() => setDay({ date: d.date, side: 'in' })}>
                            {money(d.in + d.transferIn)}
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        ),
                    },
                    {
                      key: 'out',
                      header: 'خروجی',
                      render: (d) =>
                        d.out + d.transferOut ? (
                          <button type="button" className="text-rose-600 hover:underline" onClick={() => setDay({ date: d.date, side: 'out' })}>
                            {money(d.out + d.transferOut)}
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        ),
                    },
                    {
                      key: 'closing',
                      header: 'موجودی پایان روز',
                      render: (d) => (
                        <span dir="ltr" className={`font-semibold tabular-nums ${d.closing < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                          {money(d.closing)}
                        </span>
                      ),
                    },
                    { key: 'check', header: 'مغایرت‌گیری', render: (d) => <Check row={d} /> },
                    {
                      key: 'actions',
                      header: '',
                      className: 'w-1 whitespace-nowrap',
                      // A day still to come has no bank balance yet.
                      render: (d) =>
                        d.date > today ? null : (
                        <div className="inline-flex divide-x divide-x-reverse divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white text-sm">
                          <button
                            type="button"
                            className="px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
                            onClick={() => openCheck(d)}
                          >
                            موجودی
                          </button>
                          {!d.reconciliation && d.date <= today && (
                            <button
                              type="button"
                              className="px-2 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                              aria-label="تأیید موجودی"
                              title="بانک همین را نشان می‌دهد"
                              disabled={reconcile.isLoading}
                              onClick={() => confirmCheck(d)}
                            >
                              <IconCheck className="size-4" />
                            </button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </DataView>
            </div>
          </Panel>
        </div>

        <Modal isOpen={feeOpen} onClose={() => setFeeOpen(false)} className="bg-white lg:min-w-[440px]">
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h3 className="text-lg font-bold text-slate-800">کارمزد بانکی {formatJalali(month, 'LLLL yyyy')}</h3>
              <Button variant="outline" className="!px-2" onClick={() => setFeeOpen(false)} aria-label="بستن">
                <IconX className="size-5" />
              </Button>
            </div>
            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block font-medium text-slate-700">جمع کارمزد (تومان)</label>
                  <CurrencyInput unit="toman" value={feeAmount} onValueChange={setFeeAmount} dir="ltr" className="text-left" />
                </div>
                <div>
                  <label className="mb-2 block font-medium text-slate-700">تاریخ</label>
                  <DatePickerField label="تاریخ" hideLabel value={feeDate} onSelect={setFeeDate} className="w-full justify-center gap-2" />
                </div>
              </div>
              {feeBooked && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  برای این ماه قبلاً کارمزد ثبت شده است. ثبت دوباره یک ردیف جدید اضافه می‌کند.
                </p>
              )}
            </div>
            <div className="flex gap-3 border-t border-slate-100 p-5">
              <Button className="flex-1" disabled={!feeAmount || create.isLoading} onClick={saveFee}>
                ثبت
              </Button>
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setFeeOpen(false)}>
                لغو
              </Button>
            </div>
          </div>
        </Modal>

        <DayTransactions accountId={accountId} day={day} onClose={() => setDay(null)} onChanged={daily.refresh} />

        <AccountFormModal
          account={editingAccount && fullAccount ? fullAccount : null}
          canSeeUnofficial={!!meta.data?.canSeeUnofficial}
          onClose={() => setEditingAccount(false)}
          onSaved={() => {
            meta.refresh();
            daily.refresh();
          }}
        />

        <Modal isOpen={!!checking} onClose={() => setChecking(null)} className="bg-white lg:min-w-[480px]">
          <div className="flex max-h-[90vh] min-h-0 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
              <h3 className="text-lg font-bold text-slate-800">ثبت موجودی بانک</h3>
              <Button variant="outline" className="!px-2" onClick={() => setChecking(null)} aria-label="بستن">
                <IconX className="size-5" />
              </Button>
            </div>
            <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block font-medium text-slate-700">تاریخ (پایان روز)</label>
                  <DatePickerField label="تاریخ" hideLabel value={date} onSelect={setDate} className="w-full justify-center gap-2" />
                </div>
                <div>
                  <label className="mb-2 block font-medium text-slate-700">موجودی بانک (تومان)</label>
                  <CurrencyInput unit="toman" value={bank} onValueChange={setBank} dir="ltr" className="text-left" />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">موجودی در دفتر</span>
                  <span dir="ltr" className="font-semibold tabular-nums text-slate-800">
                    {ledger === undefined ? '—' : formatMoney(ledger)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-slate-500">اختلاف</span>
                  {liveDifference === null ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    <DifferenceBadge difference={liveDifference} />
                  )}
                </div>
              </div>

              <Input label="توضیح (اختیاری)" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="flex shrink-0 gap-3 border-t border-slate-100 p-5">
              <Button className="flex-1" disabled={bank === null || reconcile.isLoading} onClick={submit}>
                ثبت
              </Button>
              {checking?.reconciliation && (
                <Button variant="outline" className="!px-3 text-rose-600" aria-label="حذف" title="حذف" onClick={dropCheck}>
                  <IconTrash className="size-5" />
                </Button>
              )}
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setChecking(null)}>
                لغو
              </Button>
            </div>
          </div>
        </Modal>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
