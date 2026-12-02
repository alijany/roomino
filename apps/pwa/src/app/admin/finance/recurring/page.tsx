'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatForeign, formatMoney } from '@/libs/format/format.util';
import { cn } from '@/libs/style/style.util.helpers';
import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { Badge } from '@/ui/atoms/ui.badge';
import { DataView, DatePickerField, Table, TableColumn } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconPlus, IconRepeat, IconX } from '@tabler/icons-react';
import { MultiPicker } from '@/app/admin/cashbook/cashbook.component.multi-picker';
import { ReactNode, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreateRecurring,
  useDeleteRecurring,
  useRecurringExpenses,
  useRecurringOptions,
  useUpdateRecurring,
} from '@/app/dashboard/finance/finance.api';
import {
  BILLING_CALENDAR_LABELS,
  CURRENCY_LABELS,
  RECURRENCE_CYCLE_LABELS,
} from '@/app/dashboard/finance/finance.constants';
import {
  BillingCalendar,
  Currency,
  RecurrenceCycle,
  RecurringExpense,
} from '@/app/dashboard/finance/finance.types';
import { describeDueDate, formatJalali } from '@/app/dashboard/finance/finance.util';

/**
 * هزینه‌های دوره‌ای — the schedules behind renewals.
 *
 * Nothing is paid from here: each cycle produces an ordinary payment request
 * that follows the same approval path as everything else.
 */
export default function RecurringPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RecurringExpense | null>(null);
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<RecurringExpense | null>(null);

  const { data, error, isLoading, refresh } = useRecurringExpenses({ limit: 50 });
  const remove = useDeleteRecurring();
  const viewing = data?.items.find((item) => item.id === viewingId) ?? null;
  const update = useUpdateRecurring();

  const act = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast.success(message);
      refresh();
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
          <span className="text-xs text-slate-500">
            {row.counterparty?.name ?? row.vendor?.name}
            {(row.cashCategory ?? row.category) ? ` · ${(row.cashCategory ?? row.category)?.name}` : ''}
          </span>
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
          <span className="text-xs text-slate-500">
            {describeDueDate({ dueDate: row.nextDueDate, status: 'approved' as never })}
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
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      headerClassName: 'text-left',
      render: (row) => (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
                        onClick={() => setViewingId(row.id)}
          >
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
                برای هر دوره، درخواست پرداخت طبق زمان‌بندی ساخته می‌شود. هر درخواست
                را می‌توان جداگانه بررسی یا رد کرد.
              </p>
            </div>
            <Button className="gap-2" onClick={() => setFormOpen(true)}>
              <IconPlus className="size-4" />
              هزینه دوره‌ای جدید
            </Button>
          </div>

          <div className="flex grow flex-col overflow-hidden ui-surface p-2">
            <div className="overflow-auto p-2 lg:p-3">
              <DataView
                data={data}
                error={error}
                isLoading={isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage="هنوز هزینه دوره‌ای ثبت نشده است. پس از ثبت، درخواست هر دوره طبق زمان‌بندی ساخته می‌شود."
                onRetry={refresh}
              >
                <Table
                  columns={columns}
                  rows={data?.items ?? []}
                  rowKey={(row) => row.id}
                />
              </DataView>
            </div>
          </div>
        </div>

        {formOpen && <RecurringForm onClose={() => setFormOpen(false)} onSaved={refresh} />}
        {editing && (
          <RecurringForm key={editing.id} schedule={editing} onClose={() => setEditing(null)} onSaved={refresh} />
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
            onDelete={() => {
              setViewingId(null);
              setPendingDelete(viewing);
            }}
          />
        )}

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

function RecurringView({
  schedule,
  busy,
  onClose,
  onEdit,
  onToggle,
  onDelete,
}: {
  schedule: RecurringExpense;
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const cycle =
    schedule.cycle === RecurrenceCycle.CUSTOM_DAYS && schedule.cycleDays
      ? `هر ${schedule.cycleDays.toLocaleString('fa-IR')} روز`
      : `${RECURRENCE_CYCLE_LABELS[schedule.cycle]} (${BILLING_CALENDAR_LABELS[schedule.calendar]})`;
  const rows: [string, ReactNode][] = [
    ['طرف‌حساب', schedule.counterparty?.name ?? schedule.vendor?.name],
    ['سرفصل', schedule.cashCategory?.name ?? schedule.category?.name],
    [
      'مبلغ هر دوره',
      schedule.currency === Currency.IRR
        ? formatMoney(schedule.amountRial ?? schedule.amountMinor)
        : formatForeign(schedule.amountMinor, schedule.currency),
    ],
    ['دوره تکرار', cycle],
    ['تاریخ شروع', schedule.startDate ? formatJalali(schedule.startDate) : undefined],
    ['سررسید بعدی', formatJalali(schedule.nextDueDate)],
    ['مسئول', schedule.owner?.name],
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

  return (
    <Modal isOpen onClose={onClose} className="bg-white lg:min-w-[460px]">
      <div className="flex min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="font-bold text-lg text-slate-800">{schedule.title}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <dl className="min-h-0 grow divide-y divide-slate-100 overflow-y-auto px-5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-medium text-slate-800">{value || '—'}</dd>
            </div>
          ))}
        </dl>

        <div className="flex shrink-0 flex-wrap gap-2 border-t border-slate-100 p-5">
          <Button className="flex-1" onClick={onEdit}>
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
  const { data: options } = useRecurringOptions();
  const create = useCreateRecurring();
  const update = useUpdateRecurring();
  const saving = create.isLoading || update.isLoading;

  const [title, setTitle] = useState(schedule?.title ?? '');
  const [counterpartyId, setCounterpartyId] = useState<number | null>(schedule?.counterparty?.id ?? null);
  const [categoryId, setCategoryId] = useState<number | null>(schedule?.cashCategory?.id ?? null);
  const [amountMinor, setAmountMinor] = useState<number | null>(schedule?.amountMinor ?? null);
  const [currency, setCurrency] = useState<Currency>(schedule?.currency ?? Currency.IRR);
  const [cycle, setCycle] = useState<RecurrenceCycle>(schedule?.cycle ?? RecurrenceCycle.MONTHLY);
  const [cycleDays, setCycleDays] = useState<number | null>(schedule?.cycleDays ?? null);
  const [calendar, setCalendar] = useState<BillingCalendar>(schedule?.calendar ?? BillingCalendar.JALALI);
  const [startDate, setStartDate] = useState<Date>(
    schedule?.startDate ? new Date(schedule.startDate) : new Date()
  );
  // On an older record with no start date, only save one the user picked.
  const [startPicked, setStartPicked] = useState(!schedule || Boolean(schedule.startDate));
  const [nextDueDate, setNextDueDate] = useState<Date>(
    schedule ? new Date(schedule.nextDueDate) : new Date(Date.now() + 30 * 86_400_000)
  );

  const isIrr = currency === Currency.IRR;
  const valid =
    title.trim().length > 0 && counterpartyId && categoryId && (amountMinor ?? 0) > 0;

  const handleSave = async () => {
    if (!valid) return;

    try {
      const fields = {
        title: title.trim(),
        counterpartyId: counterpartyId as number,
        cashCategoryId: categoryId as number,
        amountMinor: amountMinor as number,
        currency,
        cycle,
        cycleDays: cycle === RecurrenceCycle.CUSTOM_DAYS ? (cycleDays ?? 30) : undefined,
        calendar,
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
              <label className="mb-2 block font-medium text-slate-700">طرف‌حساب</label>
              <MultiPicker
                single
                tall
                placeholder="انتخاب طرف‌حساب"
                searchPlaceholder="جستجوی نام"
                options={(options?.counterparties ?? []).map((c) => ({ id: c.id, label: c.name }))}
                value={counterpartyId ? [counterpartyId] : []}
                onChange={([id]) => setCounterpartyId(id ?? null)}
              />
            </div>
            <div>
              <label className="mb-2 block font-medium text-slate-700">سرفصل</label>
              <MultiPicker
                single
                tall
                placeholder="انتخاب سرفصل"
                searchPlaceholder="جستجوی سرفصل"
                options={(options?.categories ?? []).map((c) => ({
                  id: c.id,
                  label: c.name,
                  hint: c.code,
                  group: c.groupName,
                }))}
                value={categoryId ? [categoryId] : []}
                onChange={([id]) => setCategoryId(id ?? null)}
              />
            </div>
          </div>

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

            {cycle === RecurrenceCycle.CUSTOM_DAYS ? (
              <Input
                label="هر چند روز؟"
                type="number"
                dir="ltr"
                className="text-left"
                value={cycleDays ?? ''}
                onChange={(e) => setCycleDays(Number(e.target.value) || null)}
              />
            ) : (
              <div>
                <label className="mb-2 block font-medium text-slate-700">تقویم</label>
                <Dropdown
                  items={Object.values(BillingCalendar).map((c) => ({
                    label: BILLING_CALENDAR_LABELS[c],
                    value: c,
                  }))}
                  value={calendar}
                  onChange={(value) => setCalendar(value as BillingCalendar)}
                  variant="outline"
                />
              </div>
            )}
          </div>

          <p className={cn('text-xs text-slate-500')}>
            سرویس‌های خارجی معمولاً بر تقویم میلادی صورت‌حساب می‌دهند و اجاره و خدمات
            داخلی بر تقویم شمسی.
          </p>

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

          <p className="text-xs text-slate-500">
            هفت روز پیش از سررسید، درخواست پرداخت به‌صورت خودکار ساخته می‌شود و
            یادآوری‌ها از ۳۰ روز قبل برای مسئول ارسال می‌شوند.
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
