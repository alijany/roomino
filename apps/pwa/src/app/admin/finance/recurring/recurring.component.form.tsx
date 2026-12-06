'use client';

import { CurrencyInput, Button, Dropdown, Input, Modal } from '@/ui/atoms';
import { DatePickerField } from '@/ui/molecules';
import { IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { useCreateRecurring, useUpdateRecurring } from '@/app/admin/finance/finance.api';
import { CURRENCY_LABELS, RECURRENCE_CYCLE_LABELS } from '@/app/admin/finance/finance.constants';
import { BillingCalendar, Currency, RecurrenceCycle, RecurringExpense } from '@/app/admin/finance/finance.types';

/** Registering or correcting a recurring expense. `base` is the API it writes to. */
export function RecurringForm({
  schedule,
  base,
  onClose,
  onSaved,
}: {
  schedule?: RecurringExpense;
  base?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const create = useCreateRecurring(base);
  const update = useUpdateRecurring(base);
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
