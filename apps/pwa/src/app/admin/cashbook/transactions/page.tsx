'use client';

import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button, Dropdown, Input, Modal } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import {
  IconArrowsExchange,
  IconBan,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconEye,
  IconPencil,
  IconArrowBackUp,
  IconFilterOff,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { addMonths, endOfMonth, format as formatJalali, startOfMonth } from 'date-fns-jalali';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { deleteCashTransaction, restoreCashTransaction, useCashMeta, useCashTransactions, useVoidCashTransaction } from '../cashbook.api';
import { MultiPicker } from '../cashbook.component.multi-picker';
import { TransactionDetails } from '../cashbook.component.transaction-details';
import { TransactionForm } from '../cashbook.component.transaction-form';
import { KIND_LABELS } from '../cashbook.constants';
import { CategoryIcon } from '../cashbook.icons';
import { CashKind, CashTransaction } from '../cashbook.types';
import { jalaliDate, toApiDate } from '../cashbook.util';

const PAGE_SIZE = 30;

function Amount({ tx }: { tx: CashTransaction }) {
  const tone = tx.kind === 'in' ? 'text-emerald-600' : tx.kind === 'out' ? 'text-rose-600' : 'text-slate-500';
  return (
    <span dir="ltr" className={`font-semibold tabular-nums ${tone}`}>
      {formatMoney(tx.amount, { withUnit: false })}
    </span>
  );
}

export default function CashbookTransactionsPage() {
  const { data: meta } = useCashMeta();
  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [month, setMonth] = useState(() => new Date());
  const [from, setFrom] = useState(() => startOfMonth(new Date()));
  const [to, setTo] = useState(() => endOfMonth(new Date()));
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<CashKind | 'voided' | null>(null);
  const [accountIds, setAccountIds] = useState<number[]>([]);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [tagId, setTagId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CashTransaction | null>(null);
  const [viewing, setViewing] = useState<CashTransaction | null>(null);
  const [voiding, setVoiding] = useState<CashTransaction | null>(null);
  const [restoring, setRestoring] = useState<CashTransaction | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [deleting, setDeleting] = useState<CashTransaction | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [reason, setReason] = useState('');

  const list = useCashTransactions({
    page,
    limit: PAGE_SIZE,
    kind: kind && kind !== 'voided' ? kind : undefined,
    voidedOnly: kind === 'voided' || undefined,
    accountIds,
    categoryIds,
    tagId: tagId ?? undefined,
    text: text.trim() || undefined,
    from: toApiDate(from),
    to: toApiDate(to),
  });
  const voidTx = useVoidCashTransaction();

  const change = <T,>(setter: (v: T) => void) => (value: T) => {
    setter(value);
    setPage(0);
  };
  const goToMonth = (next: Date) => {
    setMonth(next);
    setFrom(startOfMonth(next));
    setTo(endOfMonth(next));
    setPage(0);
  };
  const switchMode = (next: 'month' | 'range') => {
    setMode(next);
    // Monthly always shows a whole month; ranges start from what was on screen.
    if (next === 'month') goToMonth(month);
  };
  const pickFrom = (date: Date) => {
    setFrom(date);
    if (date > to) setTo(date);
    setPage(0);
  };
  const pickTo = (date: Date) => {
    setTo(date);
    if (date < from) setFrom(date);
    setPage(0);
  };

  const hasFilters =
    kind !== null || accountIds.length > 0 || categoryIds.length > 0 || tagId !== null ||
    !!text.trim();
  const clearFilters = () => {
    setKind(null);
    setAccountIds([]);
    setCategoryIds([]);
    setTagId(null);
    setText('');
    setPage(0);
  };

  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const confirmVoid = async () => {
    if (!voiding) return;
    try {
      await voidTx.submit({ id: voiding.id, reason });
      toast.success('تراکنش باطل شد');
      setVoiding(null);
      setReason('');
      list.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ابطال انجام نشد');
    }
  };

  const confirmRestore = async () => {
    if (!restoring) return;
    setRestoreBusy(true);
    try {
      await restoreCashTransaction(restoring.id);
      toast.success('تراکنش بازگردانده شد');
      setRestoring(null);
      list.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'بازگردانی انجام نشد');
    } finally {
      setRestoreBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteCashTransaction(deleting.id);
      toast.success('تراکنش حذف شد');
      setDeleting(null);
      list.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'حذف انجام نشد');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookTransactions.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconArrowsExchange className="size-6" />}
            title="تراکنش‌ها"
            subtitle="دریافت‌ها، پرداخت‌ها و انتقال‌ها"
            actions={
              <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {([['month', 'ماهانه'], ['range', 'بازه دلخواه']] as const).map(([value, text]) => (
              <button
                key={value}
                type="button"
                onClick={() => switchMode(value)}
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
              <DatePickerField label="از تاریخ" value={from} onSelect={pickFrom} />
              <DatePickerField label="تا تاریخ" value={to} onSelect={pickTo} />
            </>
          )}
        </div>
                <Button className="gap-2" onClick={() => setFormOpen(true)}>
                  <IconPlus className="size-4" />
                  ثبت تراکنش
                </Button>
              </div>
            }
          />

          <Panel className="grow gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-52 flex-1 sm:max-w-xs">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در شرح و طرف حساب"
                  value={text}
                  onChange={(e) => change(setText)(e.target.value)}
                />
              </div>
              <div className="w-60">
                <MultiPicker
                  placeholder="همه سرفصل‌ها"
                  searchPlaceholder="جستجوی نام یا کد سرفصل"
                  options={(meta?.categories ?? []).map((c) => ({
                    id: c.id,
                    label: c.name,
                    hint: c.code,
                    group: c.groupName,
                  }))}
                  value={categoryIds}
                  onChange={change(setCategoryIds)}
                  groupIcon={(g) => <CategoryIcon group={g} className="size-3.5" />}
                />
              </div>
              <div className="w-52">
                <MultiPicker
                  placeholder="همه حساب‌ها"
                  searchPlaceholder="جستجوی حساب"
                  options={(meta?.accounts ?? []).map((a) => ({ id: a.id, label: a.name, keywords: a.bankName ?? '' }))}
                  value={accountIds}
                  onChange={change(setAccountIds)}
                />
              </div>
              <div className="w-36">
                <Dropdown
                  variant="outline"
                  size="sm"
                  placeholder="همه نوع‌ها"
                  items={[
                    { label: 'همه نوع‌ها', value: null },
                    ...(['out', 'in', 'transfer'] as CashKind[]).map((k) => ({ label: KIND_LABELS[k], value: k })),
                    { label: 'باطل‌شده‌ها', value: 'voided' as const },
                  ]}
                  value={kind}
                  onChange={change(setKind)}
                />
              </div>
              {!!meta?.tags.length && (
                <div className="w-40">
                  <Dropdown
                    variant="outline"
                    size="sm"
                    placeholder="همه برچسب‌ها"
                    items={[{ label: 'همه برچسب‌ها', value: null }, ...meta.tags.map((t) => ({ label: t.name, value: t.id }))]}
                    value={tagId}
                    onChange={change(setTagId)}
                  />
                </div>
              )}
              {hasFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  className="ms-auto !px-2"
                  aria-label="پاک کردن فیلترها"
                  title="پاک کردن فیلترها"
                  onClick={clearFilters}
                >
                  <IconFilterOff className="size-4" />
                </Button>
              )}
            </div>

            <div className="overflow-auto">
              <DataView
                data={list.data}
                error={list.error}
                isLoading={list.isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage="در این بازه تراکنشی ثبت نشده است."
                onRetry={list.refresh}
              >
                <Table
                  rows={list.data?.items ?? []}
                  rowKey={(tx) => tx.id}
                  columns={[
                    {
                      key: 'amount',
                      header: 'مبلغ (تومان)',
                      render: (tx) => (
                        <Amount tx={tx} />
                      ),
                    },
                    {
                      key: 'date',
                      header: 'تاریخ',
                      render: (tx) => <span className="whitespace-nowrap tabular-nums">{jalaliDate(tx.date)}</span>,
                    },
                    {
                      key: 'category',
                      header: 'سرفصل',
                      render: (tx) =>
                        tx.kind === 'transfer' ? (
                          <span className="flex items-center gap-2 text-slate-600">
                            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                              <IconArrowsExchange className="size-4" />
                            </span>
                            انتقال به {tx.toAccount?.name}
                          </span>
                        ) : (
                          <span className="flex items-center gap-2 text-slate-700">
                            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                              <CategoryIcon group={tx.category?.groupName} />
                            </span>
                            {tx.category?.name ?? '—'}
                            {tx.voided && (
                              <Badge tone="muted" size="sm">
                                باطل‌شده
                              </Badge>
                            )}
                          </span>
                        ),
                    },
                    {
                      key: 'counterparty',
                      header: 'طرف حساب',
                      render: (tx) => tx.counterparty?.name ?? tx.payeeName ?? '—',
                    },
                    { key: 'account', header: 'حساب', render: (tx) => tx.account.name },
                    {
                      key: 'actions',
                      header: '',
                      className: 'w-1 whitespace-nowrap',
                      render: (tx) => (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="!px-2"
                            aria-label="مشاهده جزئیات"
                            title="مشاهده جزئیات"
                            onClick={() => setViewing(tx)}
                          >
                            <IconEye className="size-4" />
                          </Button>
                          {tx.voided && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="!px-2"
                              aria-label="بازگردانی"
                              title="بازگردانی"
                              onClick={() => setRestoring(tx)}
                            >
                              <IconArrowBackUp className="size-4" />
                            </Button>
                          )}
                          {tx.voided && !tx.fromTasmino && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="!px-2 text-rose-600"
                              aria-label="حذف"
                              title="حذف"
                              onClick={() => setDeleting(tx)}
                            >
                              <IconTrash className="size-4" />
                            </Button>
                          )}
                          {!tx.voided && (
                            <Menu as="div" className="relative">
                              <MenuButton
                                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2 text-slate-600 transition hover:bg-slate-50"
                                aria-label="گزینه‌های بیشتر"
                                title="گزینه‌های بیشتر"
                              >
                                <IconDots className="size-4" />
                              </MenuButton>
                              <MenuItems
                                anchor="bottom start"
                                className="z-50 mt-1 w-36 rounded-xl border border-slate-100 bg-white p-1 text-sm shadow-lg focus:outline-none"
                              >
                                <MenuItem>
                                  <button
                                    type="button"
                                    onClick={() => setEditing(tx)}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-slate-700 data-[focus]:bg-slate-50"
                                  >
                                    <IconPencil className="size-4" />
                                    ویرایش
                                  </button>
                                </MenuItem>
                                <MenuItem>
                                  <button
                                    type="button"
                                    onClick={() => setVoiding(tx)}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-rose-600 data-[focus]:bg-rose-50"
                                  >
                                    <IconBan className="size-4" />
                                    ابطال
                                  </button>
                                </MenuItem>
                              </MenuItems>
                            </Menu>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </DataView>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm text-slate-500">
              <span>{total.toLocaleString('fa-IR')} تراکنش</span>
              {pages > 1 && (
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    قبلی
                  </Button>
                  <span className="tabular-nums">
                    {(page + 1).toLocaleString('fa-IR')} از {pages.toLocaleString('fa-IR')}
                  </span>
                  <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
                    بعدی
                  </Button>
                </div>
              )}
            </div>
          </Panel>
        </div>

        <TransactionDetails
          tx={viewing}
          onClose={() => setViewing(null)}
          onRestore={(tx) => {
            setViewing(null);
            setRestoring(tx);
          }}
          onDelete={(tx) => {
            setViewing(null);
            setDeleting(tx);
          }}
          onEdit={(tx) => {
            setViewing(null);
            setEditing(tx);
          }}
        />

        <TransactionForm isOpen={formOpen} onClose={() => setFormOpen(false)} onSaved={list.refresh} />
        <TransactionForm isOpen={!!editing} editing={editing} onClose={() => setEditing(null)} onSaved={list.refresh} />

        <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} className="bg-white lg:min-w-[420px]">
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">حذف تراکنش</h3>
              <Button variant="outline" className="!px-2" onClick={() => setDeleting(null)} aria-label="بستن">
                <IconX className="size-5" />
              </Button>
            </div>
            <p className="text-sm leading-7 text-slate-500">
              تراکنش همراه با پیوست‌هایش برای همیشه پاک می‌شود و برگشت ندارد.
            </p>
            <div className="flex gap-3">
              <Button className="flex-1 !bg-rose-600" disabled={deleteBusy} onClick={confirmDelete}>
                حذف
              </Button>
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setDeleting(null)}>
                انصراف
              </Button>
            </div>
          </div>
        </Modal>

        <Modal isOpen={!!restoring} onClose={() => setRestoring(null)} className="bg-white lg:min-w-[420px]">
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">بازگردانی تراکنش</h3>
              <Button variant="outline" className="!px-2" onClick={() => setRestoring(null)} aria-label="بستن">
                <IconX className="size-5" />
              </Button>
            </div>
            <p className="text-sm text-slate-500">
              تراکنش دوباره به موجودی حساب و گزارش‌ها برمی‌گردد. دلیل ابطال قبلی پاک می‌شود.
            </p>
            <div className="flex gap-3">
              <Button className="flex-1" disabled={restoreBusy} onClick={confirmRestore}>
                بازگردانی
              </Button>
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setRestoring(null)}>
                انصراف
              </Button>
            </div>
          </div>
        </Modal>

        <Modal isOpen={!!voiding} onClose={() => setVoiding(null)} className="bg-white lg:min-w-[420px]">
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">ابطال تراکنش</h3>
              <Button variant="outline" className="!px-2" onClick={() => setVoiding(null)}>
                <IconX className="size-5" />
              </Button>
            </div>
            <p className="text-sm text-slate-500">تراکنش باطل از موجودی و گزارش‌ها کنار می‌رود، ولی در فهرست می‌ماند.</p>
            <Input label="دلیل ابطال" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex gap-3">
              <Button className="flex-1" disabled={!reason.trim() || voidTx.isLoading} onClick={confirmVoid}>
                ابطال
              </Button>
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setVoiding(null)}>
                انصراف
              </Button>
            </div>
          </div>
        </Modal>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
