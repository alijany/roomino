'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { Role } from '@/components/auth/auth.constants.roles';
import { useAuth } from '@/components/auth/auth.context.provider';
import { UserPicker, PickableUser } from '@/components/users/users.component.user-picker';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatForeign, formatMoney } from '@/libs/format/format.util';
import { cn } from '@/libs/style/style.util.helpers';
import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { Badge } from '@/ui/atoms/ui.badge';
import { DataView, DatePickerField, Pagination, Table, TableColumn } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconChevronLeft, IconChevronRight, IconPlus, IconRepeat, IconSearch, IconX } from '@tabler/icons-react';
import { differenceInCalendarDays, endOfDay, startOfDay } from 'date-fns';
import { addMonths, endOfMonth, format as formatDate, startOfMonth } from 'date-fns-jalali';
import Link from 'next/link';
import { ReactNode, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreateRecurring,
  useCreateRecurringRequest,
  useDeleteRecurring,
  useRecurringDueCount,
  useRecurringExpense,
  useRecurringExpenses,
  useRecurringPayments,
  useUpdateRecurring,
} from '@/app/admin/finance/finance.api';
import { PayRequest } from '@/app/admin/finance/finance.component.pay-request';
import {
  BILLING_CALENDAR_LABELS,
  CURRENCY_LABELS,
  RECURRENCE_CYCLE_LABELS,
} from '@/app/admin/finance/finance.constants';
import {
  BillingCalendar,
  Currency,
  RecurrenceCycle,
  RecurringExpense,
} from '@/app/admin/finance/finance.types';
import { describeDueDate, formatJalali } from '@/app/admin/finance/finance.util';

/**
 * هزینه‌های دوره‌ای — the schedules behind renewals.
 *
 * Nothing is paid from here: each cycle produces an ordinary payable.
 */
export default function RecurringPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RecurringExpense | null>(null);
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<RecurringExpense | null>(null);

  const [text, setText] = useState('');
  const [state, setState] = useState<'active' | 'inactive' | 'all'>('active');
  const [payment, setPayment] = useState<'any' | 'due' | 'queued'>('any');
  const [cycle, setCycle] = useState<RecurrenceCycle | 'any'>('any');
  const [owner, setOwner] = useState<PickableUser | null>(null);
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<'all' | 'month' | 'range'>('all');
  const [month, setMonth] = useState(() => new Date());
  const [from, setFrom] = useState(() => startOfMonth(new Date()));
  const [to, setTo] = useState(() => endOfMonth(new Date()));
  // «همه» sends no dates at all.
  const first = mode === 'month' ? startOfMonth(month) : from;
  const last = mode === 'month' ? endOfMonth(month) : to;
  /** Any change of filter goes back to the first page. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(0);
    };
  const filtered = Boolean(text || owner || state !== 'active' || payment !== 'any' || cycle !== 'any' || mode !== 'all');

  const { data, error, isLoading, refresh } = useRecurringExpenses({
    page,
    limit: 20,
    text: text || undefined,
    state,
    payment: payment === 'any' ? undefined : payment,
    cycle: cycle === 'any' ? undefined : cycle,
    ownerId: owner?.id,
    dueFrom: mode === 'all' ? undefined : startOfDay(first).toISOString(),
    dueTo: mode === 'all' ? undefined : endOfDay(last).toISOString(),
  });
  const remove = useDeleteRecurring();
  const createRequest = useCreateRecurringRequest();
  // The request being paid, in a modal over this page.
  const [payingId, setPayingId] = useState<number | null>(null);
  const { hasAnyRole } = useAuth();
  const canPay = hasAnyRole([Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN]);
  const [requesting, setRequesting] = useState<RecurringExpense | null>(null);
  // «?id=3» opens that one: a payable links back to its schedule here.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    if (id) setViewingId(id);
  }, []);
  // Fetched by id: it may be filtered out of the list, or just switched off.
  const { data: opened, refresh: refreshOpened } = useRecurringExpense(viewingId);
  const viewing = viewingId && opened?.id === viewingId ? opened : null;
  const update = useUpdateRecurring();
  const dueCount = useRecurringDueCount();

  /** The list and the menu badge move together. */
  const reload = () => {
    refresh();
    dueCount.refresh();
    if (viewingId) refreshOpened();
  };

  const [coversCycle, setCoversCycle] = useState(true);

  /** Always asks first, saying what the payment is for. */
  const pay = (schedule: RecurringExpense) => {
    // Far from the due date it is usually not that cycle being paid.
    setCoversCycle(
      schedule.pending?.coversCycle ?? differenceInCalendarDays(new Date(schedule.nextDueDate), new Date()) <= 10
    );
    setRequesting(schedule);
  };
  const queued = requesting?.pending;
  const cycleDate = queued?.coversCycle ? queued.dueDate : requesting?.nextDueDate;

  const act = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast.success(message);
      reload();
    } catch (actionError) {
      toast.error((actionError as Error)?.message ?? 'عملیات انجام نشد');
    }
  };

  const columns: TableColumn<RecurringExpense>[] = [
    {
      key: 'title',
      header: 'عنوان',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-slate-800">{row.title}</span>
          {row.description && <span className="block max-w-56 truncate text-xs text-slate-500">{row.description}</span>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'مبلغ هر دوره',
      render: (row) => (
        <span className="whitespace-nowrap font-semibold tabular-nums text-slate-800">
          {row.currency === Currency.IRR
            ? formatMoney(row.amountRial ?? row.amountMinor)
            : formatForeign(row.amountMinor, row.currency)}
        </span>
      ),
    },
    {
      key: 'next',
      header: 'سررسید بعدی',
      render: (row) => (
        <div className="flex flex-col items-start gap-0.5">
          <span className="tabular-nums text-slate-700">{formatJalali(row.nextDueDate)}</span>
          <span className={cn('text-xs', row.due ? 'font-semibold text-rose-600' : 'text-slate-500')}>
            {describeDueDate(row.nextDueDate)}
          </span>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'مسئول',
      render: (row) => <span className="whitespace-nowrap text-slate-600">{row.owner?.name || '—'}</span>,
    },
    {
      key: 'state',
      header: 'وضعیت',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Badge tone={row.active ? 'success' : 'muted'}>
            {row.active ? 'فعال' : 'غیرفعال'}
          </Badge>
          {row.pending && <Badge tone="warning">در صف پرداخت</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      headerClassName: 'text-left',
      render: (row) => (
        <div className="flex justify-end gap-2">
          {canPay && (row.active || row.pending) && (
            <Button variant={row.due ? undefined : 'outline'} size="sm" onClick={() => pay(row)}>
              پرداخت
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setViewingId(row.id)}>
            مشاهده
          </Button>
        </div>
      ),
    },
  ];

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.financeRecurring.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconRepeat className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>هزینه‌های دوره‌ای</h1>
              <p>
                چند روز مانده به سررسید، تعدادشان روی منو می‌آید.
              </p>
            </div>
            <Button className="gap-2" onClick={() => setFormOpen(true)}>
              <IconPlus className="size-4" />
              هزینه دوره‌ای جدید
            </Button>
          </div>

          <div className="flex grow flex-col overflow-hidden ui-surface p-2">
            <div className="flex flex-wrap items-center gap-2 px-2 pt-1">
              <div className="min-w-52 flex-1 sm:max-w-xs">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در عنوان و توضیحات"
                  value={text}
                  onChange={(e) => change(setText)(e.target.value)}
                />
              </div>
              <div className="w-44">
                <Dropdown
                  variant="outline"
                  items={[
                    { value: 'active', label: 'فعال' },
                    { value: 'inactive', label: 'غیرفعال' },
                    { value: 'all', label: 'همه وضعیت‌ها' },
                  ]}
                  value={state}
                  onChange={(value) => change(setState)(value as typeof state)}
                />
              </div>
              <div className="w-44">
                <Dropdown
                  variant="outline"
                  items={[
                    { value: 'any', label: 'همه پرداخت‌ها' },
                    { value: 'due', label: 'موعد پرداخت' },
                    { value: 'queued', label: 'در صف پرداخت' },
                  ]}
                  value={payment}
                  onChange={(value) => change(setPayment)(value as typeof payment)}
                />
              </div>
              <div className="w-40">
                <Dropdown
                  variant="outline"
                  items={[
                    { value: 'any', label: 'همه دوره‌ها' },
                    ...Object.values(RecurrenceCycle).map((c) => ({ value: c, label: RECURRENCE_CYCLE_LABELS[c] })),
                  ]}
                  value={cycle}
                  onChange={(value) => change(setCycle)(value as typeof cycle)}
                />
              </div>
              <div className="w-52">
                <UserPicker
                  value={owner}
                  onChange={change(setOwner)}
                  placeholder="همه مسئولان"
                  source="/admin/finance/recurring/owners"
                />
              </div>
              <div role="group" aria-label="بازه سررسید" className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    ['all', 'همه تاریخ‌ها'],
                    ['month', 'ماهانه'],
                    ['range', 'بازه دلخواه'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => change(setMode)(value)}
                    className={cn(
                      'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition',
                      mode === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {mode === 'month' && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="!px-2"
                    aria-label="ماه قبل"
                    onClick={() => change(setMonth)(addMonths(month, -1))}
                  >
                    <IconChevronRight className="size-4" />
                  </Button>
                  <span className="min-w-28 text-center text-sm font-semibold text-slate-700">
                    {formatDate(month, 'LLLL yyyy')}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="!px-2"
                    aria-label="ماه بعد"
                    onClick={() => change(setMonth)(addMonths(month, 1))}
                  >
                    <IconChevronLeft className="size-4" />
                  </Button>
                </div>
              )}
              {mode === 'range' && (
                <>
                  <DatePickerField label="سررسید از" value={from} onSelect={change(setFrom)} />
                  <DatePickerField label="سررسید تا" value={to} onSelect={change(setTo)} />
                </>
              )}
            </div>

            <div className="overflow-auto p-2 lg:p-3">
              <DataView
                data={data}
                error={error}
                isLoading={isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage={filtered ? 'موردی با این فیلتر پیدا نشد.' : 'هزینه دوره‌ای فعالی نیست.'}
                onRetry={refresh}
              >
                <Table
                  columns={columns}
                  rows={data?.items ?? []}
                  rowKey={(row) => row.id}
                />
                {data?.meta && data.meta.pageCount > 1 && (
                  <div className="pt-6">
                    <Pagination
                      itemPerPage={20}
                      page={page + 1}
                      totalCount={data.meta.total}
                      onNavigate={(next) => {
                        setPage(next - 1);
                        return '#';
                      }}
                    />
                  </div>
                )}
              </DataView>
            </div>
          </div>
        </div>

        {formOpen && <RecurringForm onClose={() => setFormOpen(false)} onSaved={reload} />}
        {editing && (
          <RecurringForm key={editing.id} schedule={editing} onClose={() => setEditing(null)} onSaved={reload} />
        )}

        {viewing && (
          <RecurringView
            schedule={viewing}
            busy={update.isLoading}
            onClose={() => setViewingId(null)}
            onEdit={() => {
              setViewingId(null);
              setEditing(viewing);
            }}
            onToggle={() =>
              act(
                () => update.submit({ id: viewing.id, data: { active: !viewing.active } }),
                viewing.active ? 'هزینه دوره‌ای غیرفعال شد' : 'هزینه دوره‌ای فعال شد'
              )
            }
            onRequest={
              canPay && (viewing.active || viewing.pending)
                ? () => {
                    setViewingId(null);
                    pay(viewing);
                  }
                : undefined
            }
            onDelete={() => {
              setViewingId(null);
              setPendingDelete(viewing);
            }}
          />
        )}

        {payingId && (
          <PayRequest
            requestId={payingId}
            onClose={() => {
              setPayingId(null);
              reload();
            }}
            onPaid={reload}
          />
        )}

        <ConfirmModal
          isOpen={requesting !== null}
          onClose={() => setRequesting(null)}
          onConfirm={async () => {
            if (!requesting) return;
            setRequesting(null);
            try {
              const made = await createRequest.submit({ id: requesting.id, coversCycle });
              reload();
              if (made) setPayingId(made.id);
            } catch (error) {
              toast.error((error as Error)?.message ?? 'ساخت درخواست انجام نشد');
            }
          }}
          title="پرداخت هزینه دوره‌ای"
          message={
            queued
              ? `درخواست پرداخت «${requesting?.title}» در صف است. ادامه می‌دهید؟`
              : `برای «${requesting?.title ?? ''}» درخواست پرداخت ساخته شود؟`
          }
          confirmButtonText="ادامه و پرداخت"
          cancelButtonText="بازگشت"
        >
          <div className="flex flex-col items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <ToggleSwitch
                size="sm"
                checked={coversCycle}
                disabled={queued?.partlyPaid}
                onChange={() => setCoversCycle((on) => !on)}
              />
              این پرداخت بابت سررسید {formatJalali(cycleDate)} است
            </label>
            <p className="text-xs text-slate-500">
              {coversCycle
                ? 'بعد از تسویه کامل، سررسید یک دوره جلو می‌رود.'
                : 'پرداخت جداگانه است و سررسید تغییر نمی‌کند.'}
              {queued?.partlyPaid && ' بخشی پرداخت شده و قابل تغییر نیست.'}
            </p>
          </div>
        </ConfirmModal>

        <ConfirmModal
          isOpen={pendingDelete !== null}
          onClose={() => setPendingDelete(null)}
          onConfirm={async () => {
            if (!pendingDelete) return;
            await act(
              () => remove.submit(pendingDelete.id),
              'هزینه دوره‌ای حذف یا غیرفعال شد'
            );
            setPendingDelete(null);
          }}
          title="حذف هزینه دوره‌ای"
          message={`«${pendingDelete?.title ?? ''}» حذف شود؟ اگر قبلاً درخواستی ساخته باشد، به جای حذف غیرفعال می‌شود تا سوابق حفظ بماند.`}
          confirmButtonText="حذف"
          cancelButtonText="بازگشت"
        />
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}

function PaymentHistory({ scheduleId }: { scheduleId: number }) {
  const { data, error, isLoading, refresh } = useRecurringPayments(scheduleId);

  return (
    <DataView
      data={data}
      error={error}
      isLoading={isLoading}
      isEmpty={(d) => !d?.length}
      emptyMessage="هنوز پرداختی ثبت نشده است."
      onRetry={refresh}
    >
      <ul className="divide-y divide-slate-100">
        {data?.map((item) => (
          <li key={item.id}>
            <Link
              href={`/admin/finance/queue?request=${item.id}`}
              className="flex items-center justify-between gap-3 rounded-lg py-3 text-sm hover:bg-slate-50"
            >
              <div className="min-w-0">
                <div className="font-medium text-slate-800">
                  {item.dueDate ? `سررسید ${formatJalali(item.dueDate)}` : 'پرداخت جداگانه'}
                </div>
                <div className="mt-1 truncate text-xs text-slate-500">
                  {item.paidOn
                    ? [`پرداخت ${formatJalali(item.paidOn)}`, ...item.accounts].join(' · ')
                    : 'هنوز پرداخت نشده'}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {item.paid > 0 && (
                  <span className="font-semibold tabular-nums text-slate-800">{formatMoney(item.paid)}</span>
                )}
                <Badge tone={item.status === 'paid' ? 'success' : 'warning'}>
                  {item.status === 'paid' ? 'پرداخت‌شده' : 'در صف پرداخت'}
                </Badge>
              </div>
              <IconChevronLeft className="size-4 shrink-0 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </DataView>
  );
}

function RecurringView({
  schedule,
  busy,
  onClose,
  onEdit,
  onToggle,
  onRequest,
  onDelete,
}: {
  schedule: RecurringExpense;
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onToggle: () => void;
  /** Missing when the viewer may not raise one, or the schedule is off. */
  onRequest?: () => void;
  onDelete: () => void;
}) {
  const cycle =
    schedule.cycle === RecurrenceCycle.CUSTOM_DAYS && schedule.cycleDays
      ? `هر ${schedule.cycleDays.toLocaleString('fa-IR')} روز`
      : `${RECURRENCE_CYCLE_LABELS[schedule.cycle]} (${BILLING_CALENDAR_LABELS[schedule.calendar]})`;
  const rows: [string, ReactNode][] = [
    [
      'مبلغ هر دوره',
      schedule.currency === Currency.IRR
        ? formatMoney(schedule.amountRial ?? schedule.amountMinor)
        : formatForeign(schedule.amountMinor, schedule.currency),
    ],
    ['دوره تکرار', cycle],
    ['تاریخ شروع', schedule.startDate ? formatJalali(schedule.startDate) : undefined],
    ['سررسید بعدی', formatJalali(schedule.nextDueDate)],
    ['یادآوری پرداخت', `${schedule.leadDays.toLocaleString('fa-IR')} روز قبل از سررسید`],
    ['مسئول', schedule.owner?.name],
    ...(schedule.description
      ? [['توضیحات', <span key="description" className="whitespace-pre-line">{schedule.description}</span>] as [string, ReactNode]]
      : []),
    [
      'وضعیت',
      <ToggleSwitch
        key="state"
        size="sm"
        checked={schedule.active}
        onChange={onToggle}
        disabled={busy}
        onColor="bg-emerald-500"
        aria-label="فعال یا غیرفعال"
      />,
    ],
  ];

  const [tab, setTab] = useState<'details' | 'payments'>('details');

  return (
    <Modal isOpen onClose={onClose} className="bg-white lg:min-w-[460px]">
      <div className="flex min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="font-bold text-lg text-slate-800">{schedule.title}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="mx-5 mt-4 grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              ['details', 'جزئیات'],
              ['payments', 'پرداخت‌ها'],
            ] as const
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cn(
                'rounded-lg py-2 text-sm font-medium transition',
                tab === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
              )}
            >
              {text}
            </button>
          ))}
        </div>

        {tab === 'details' ? (
        <dl className="min-h-0 grow divide-y divide-slate-100 overflow-y-auto px-5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-medium text-slate-800">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        ) : (
          <div className="min-h-0 grow overflow-y-auto px-5 py-2">
            <PaymentHistory scheduleId={schedule.id} />
          </div>
        )}

        <div className="flex shrink-0 flex-wrap gap-2 border-t border-slate-100 p-5">
          {onRequest && (
            <Button className="flex-1" onClick={onRequest}>
              پرداخت
            </Button>
          )}
          <Button variant="outline" className={onRequest ? '' : 'flex-1'} onClick={onEdit}>
            ویرایش
          </Button>
          <Button variant="outline" className="text-rose-500" onClick={onDelete}>
            حذف
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function RecurringForm({
  schedule,
  onClose,
  onSaved,
}: {
  schedule?: RecurringExpense;
  onClose: () => void;
  onSaved: () => void;
}) {
  const create = useCreateRecurring();
  const update = useUpdateRecurring();
  const saving = create.isLoading || update.isLoading;

  const [title, setTitle] = useState(schedule?.title ?? '');
  const [description, setDescription] = useState(schedule?.description ?? '');
  const [amountMinor, setAmountMinor] = useState<number | null>(schedule?.amountMinor ?? null);
  const [currency, setCurrency] = useState<Currency>(schedule?.currency ?? Currency.IRR);
  const [cycle, setCycle] = useState<RecurrenceCycle>(schedule?.cycle ?? RecurrenceCycle.MONTHLY);
  const [cycleDays, setCycleDays] = useState<number | null>(schedule?.cycleDays ?? null);
  // Not asked for: Jalali, and an older schedule keeps what it had.
  const calendar = schedule?.calendar ?? BillingCalendar.JALALI;
  const [startDate, setStartDate] = useState<Date>(
    schedule?.startDate ? new Date(schedule.startDate) : new Date()
  );
  // On an older record with no start date, only save one the user picked.
  const [startPicked, setStartPicked] = useState(!schedule || Boolean(schedule.startDate));
  const [nextDueDate, setNextDueDate] = useState<Date>(
    schedule ? new Date(schedule.nextDueDate) : new Date(Date.now() + 30 * 86_400_000)
  );

  const [leadDays, setLeadDays] = useState<number | null>(schedule?.leadDays ?? 4);

  const isIrr = currency === Currency.IRR;
  const valid = title.trim().length > 0 && (amountMinor ?? 0) > 0;

  const handleSave = async () => {
    if (!valid) return;

    try {
      const fields = {
        title: title.trim(),
        description: description.trim(),
        amountMinor: amountMinor as number,
        currency,
        cycle,
        cycleDays: cycle === RecurrenceCycle.CUSTOM_DAYS ? (cycleDays ?? 30) : undefined,
        calendar,
        leadDays: leadDays ?? 4,
        ...(startPicked ? { startDate: startDate.toISOString() } : {}),
      };

      if (schedule) {
        // An unchanged date is left out: sending it would repeat reminders already sent.
        const moved = nextDueDate.getTime() !== new Date(schedule.nextDueDate).getTime();
        await update.submit({
          id: schedule.id,
          data: { ...fields, ...(moved ? { nextDueDate: nextDueDate.toISOString() } : {}) },
        });
      } else {
        await create.submit({ ...fields, nextDueDate: nextDueDate.toISOString() });
      }
      toast.success(schedule ? 'تغییرات ذخیره شد' : 'هزینه دوره‌ای ثبت شد');
      onSaved();
      onClose();
    } catch (createError) {
      toast.error((createError as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  return (
    <Modal isOpen onClose={onClose} className="bg-white lg:min-w-[520px]">
      <div className="flex min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="font-bold text-lg text-slate-800">
            {schedule ? 'ویرایش هزینه دوره‌ای' : 'هزینه دوره‌ای جدید'}
          </h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <Input
            label="عنوان"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثلاً اشتراک سالانه Figma"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block font-medium text-slate-700">واحد پول</label>
              <Dropdown
                items={Object.values(Currency).map((c) => ({
                  label: CURRENCY_LABELS[c],
                  value: c,
                }))}
                value={currency}
                onChange={(value) => setCurrency(value as Currency)}
                variant="outline"
              />
            </div>

            {isIrr ? (
              <CurrencyInput
                label="مبلغ هر دوره (تومان)"
                unit="toman"
                value={amountMinor}
                onValueChange={setAmountMinor}
              />
            ) : (
              <Input
                label={`مبلغ هر دوره (${currency})`}
                type="number"
                dir="ltr"
                className="text-left"
                value={amountMinor ? amountMinor / 100 : ''}
                onChange={(e) =>
                  setAmountMinor(
                    e.target.value ? Math.round(Number(e.target.value) * 100) : null
                  )
                }
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block font-medium text-slate-700">دوره تکرار</label>
              <Dropdown
                items={Object.values(RecurrenceCycle).map((c) => ({
                  label: RECURRENCE_CYCLE_LABELS[c],
                  value: c,
                }))}
                value={cycle}
                onChange={(value) => setCycle(value as RecurrenceCycle)}
                variant="outline"
              />
            </div>

            <Input
              label="یادآوری پرداخت (چند روز قبل)"
              type="number"
              min={0}
              max={365}
              dir="ltr"
              className="text-left"
              value={leadDays ?? ''}
              onChange={(e) =>
                setLeadDays(
                  e.target.value === '' ? null : Math.min(365, Math.max(0, Math.trunc(Number(e.target.value))))
                )
              }
            />
          </div>

          {cycle === RecurrenceCycle.CUSTOM_DAYS && (
            <Input
              label="هر چند روز؟"
              type="number"
              dir="ltr"
              className="text-left"
              value={cycleDays ?? ''}
              onChange={(e) => setCycleDays(Number(e.target.value) || null)}
            />
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block font-medium text-slate-700">تاریخ شروع</label>
              <DatePickerField
                label="شروع"
                hideLabel
                className="w-full justify-start gap-2"
                value={startDate}
                onSelect={(date) => {
                  setStartDate(date);
                  setStartPicked(true);
                }}
              />
            </div>

            <div>
              <label className="mb-2 block font-medium text-slate-700">
                سررسید بعدی
              </label>
              <DatePickerField
                label="سررسید"
                hideLabel
                className="w-full justify-start gap-2"
                value={nextDueDate}
                minSelectableDate={
                  new Date(
                    Math.min(Date.now() - 86_400_000, schedule ? new Date(schedule.nextDueDate).getTime() : Infinity)
                  )
                }
                onSelect={setNextDueDate}
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block font-medium text-slate-700">توضیحات</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </div>

          <p className="text-xs text-slate-500">
            از موعد یادآوری روی منو شمرده می‌شود و روز سررسید اعلان می‌آید.
          </p>
        </div>

        <div className="flex shrink-0 gap-3 border-t border-slate-100 p-5">
          <Button
            className="flex-1"
            disabled={!valid || saving}
            onClick={handleSave}
          >
            {saving ? 'در حال ذخیره...' : schedule ? 'ذخیره تغییرات' : 'ثبت هزینه دوره‌ای'}
          </Button>
          <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
            لغو
          </Button>
        </div>
      </div>
    </Modal>
  );
}
