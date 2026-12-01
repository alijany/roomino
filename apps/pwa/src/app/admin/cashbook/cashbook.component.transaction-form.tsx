'use client';

import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import { IconX } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useCashMeta, useCreateCashTransaction, useUpdateCashTransaction } from './cashbook.api';
import { CategoryPicker } from './cashbook.component.category-picker';
import { MultiPicker } from './cashbook.component.multi-picker';
import { KIND_LABELS, MONTH_NAMES } from './cashbook.constants';
import { CashKind, CashTransaction } from './cashbook.types';
import { fromApiDate, toApiDate } from './cashbook.util';

const KINDS: CashKind[] = ['out', 'in', 'transfer'];

/** Add a payment, a receipt or a transfer between the company's accounts. */
export function TransactionForm({
  isOpen,
  onClose,
  onSaved,
  initialKind = 'out',
  editing,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialKind?: CashKind;
  /** A transaction to correct instead of adding a new one. */
  editing?: CashTransaction | null;
}) {
  const { data: meta } = useCashMeta();
  const create = useCreateCashTransaction();
  const update = useUpdateCashTransaction();
  const saving = create.isLoading || update.isLoading;

  const [kind, setKind] = useState<CashKind>(initialKind);
  const [date, setDate] = useState(new Date());
  const [amount, setAmount] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [counterpartyId, setCounterpartyId] = useState<number | null>(null);
  const [counterpartyName, setCounterpartyName] = useState('');
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [official, setOfficial] = useState(true);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [periodMonth, setPeriodMonth] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setKind(editing.kind);
      setDate(fromApiDate(editing.date));
      setAmount(Number(editing.amount));
      setAccountId(editing.account.id);
      setToAccountId(editing.toAccount?.id ?? null);
      setCategoryId(editing.category?.id ?? null);
      setCounterpartyId(editing.counterparty?.id ?? null);
      setCounterpartyName('');
      setDescription(editing.description ?? '');
      setReference(editing.reference ?? '');
      setOfficial(editing.official);
      setTagIds(editing.tags.map((t) => t.id));
      setPeriodMonth(editing.periodMonth);
    } else {
      setKind(initialKind);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialKind, editing?.id]);

  const accounts = useMemo(() => meta?.accounts.filter((a) => a.active) ?? [], [meta]);
  const accountOptions = useMemo(
    () => accounts.map((a) => ({ id: a.id, label: a.name, keywords: a.bankName ?? '' })),
    [accounts],
  );
  const categories = useMemo(
    () => meta?.categories.filter((c) => c.active && c.direction === kind) ?? [],
    [meta, kind],
  );
  const counterparties = useMemo(() => meta?.counterparties.filter((c) => c.active) ?? [], [meta]);
  const tags = useMemo(() => meta?.tags.filter((t) => t.active) ?? [], [meta]);

  const reset = () => {
    setAmount(null);
    setCategoryId(null);
    setCounterpartyId(null);
    setCounterpartyName('');
    setDescription('');
    setReference('');
    setTagIds([]);
    setPeriodMonth(null);
  };

  const transfer = kind === 'transfer';
  const canSave =
    !!amount &&
    !!accountId &&
    (transfer ? !!toAccountId && toAccountId !== accountId : !!categoryId);

  const save = async () => {
    if (!canSave || !amount || !accountId) return;
    try {
      const body = {
        kind,
        date: toApiDate(date),
        amount,
        accountId,
        toAccountId: transfer ? toAccountId ?? undefined : undefined,
        categoryId: transfer ? undefined : categoryId ?? undefined,
        counterpartyId: counterpartyId ?? undefined,
        counterpartyName: !counterpartyId && counterpartyName.trim() ? counterpartyName.trim() : undefined,
        periodMonth: periodMonth ?? undefined,
        description: description.trim() || undefined,
        reference: reference.trim() || undefined,
        official,
        tagIds,
      };
      if (editing) await update.submit({ id: editing.id, body });
      else await create.submit(body);
      toast.success(editing ? 'ذخیره شد' : 'ثبت شد');
      if (!editing) reset();
      onSaved();
      onClose();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره انجام نشد');
    }
  };

  const label = (text: string) => (
    <label className="mb-2 block font-medium text-slate-700">{text}</label>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="bg-white lg:min-w-[520px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">{editing ? 'ویرایش تراکنش' : 'ثبت تراکنش'}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {KINDS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setKind(value);
                  setCategoryId(null);
                }}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  kind === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                }`}
              >
                {KIND_LABELS[value]}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              {label('مبلغ (تومان)')}
              <CurrencyInput unit="toman" value={amount} onValueChange={setAmount} dir="ltr" className="text-left" />
            </div>
            <div>
              {label('تاریخ')}
              <DatePickerField label="تاریخ" hideLabel value={date} onSelect={setDate} className="w-full justify-center gap-2" />
            </div>
          </div>

          <div className={transfer ? 'grid gap-4 sm:grid-cols-2' : ''}>
            <div>
              {label(transfer ? 'از حساب' : kind === 'in' ? 'واریز به حساب' : 'پرداخت از حساب')}
              <MultiPicker single tall placeholder="انتخاب حساب" searchPlaceholder="جستجوی حساب" options={accountOptions} value={accountId ? [accountId] : []} onChange={([id]) => setAccountId(id ?? null)} />
            </div>
            {transfer && (
              <div>
                {label('به حساب')}
                <MultiPicker single tall placeholder="انتخاب حساب" searchPlaceholder="جستجوی حساب" options={accountOptions.filter((o) => o.id !== accountId)} value={toAccountId ? [toAccountId] : []} onChange={([id]) => setToAccountId(id ?? null)} />
              </div>
            )}
          </div>

          {!transfer && (
            <>
              <div>
                {label('سرفصل')}
                <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} />
              </div>
              <div>
                {label('طرف حساب')}
                <Dropdown
                  items={[
                    { label: 'بدون طرف حساب', value: null },
                    ...counterparties.map((c) => ({ label: c.name, value: c.id })),
                  ]}
                  value={counterpartyId}
                  onChange={setCounterpartyId}
                  placeholder="انتخاب از فهرست"
                  variant="outline"
                />
                {!counterpartyId && (
                  <Input
                    className="mt-2"
                    placeholder="یا نام طرف حساب جدید را بنویسید"
                    value={counterpartyName}
                    onChange={(e) => setCounterpartyName(e.target.value)}
                  />
                )}
              </div>
            </>
          )}

          <Input
            label="شرح"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="شماره پیگیری / فاکتور"
              dir="ltr"
              className="text-left"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <div>
              {label('مربوط به ماه')}
              <Dropdown
                items={[
                  { label: 'همان ماه تاریخ', value: null },
                  ...MONTH_NAMES.map((name, i) => ({ label: name, value: i + 1 })),
                ]}
                value={periodMonth}
                onChange={setPeriodMonth}
                variant="outline"
              />
            </div>
          </div>

          {tags.length > 0 && (
            <div>
              {label('برچسب‌ها')}
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const on = tagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() =>
                        setTagIds(on ? tagIds.filter((id) => id !== tag.id) : [...tagIds, tag.id])
                      }
                      className={`rounded-full border px-3 py-1 text-sm transition ${
                        on
                          ? 'border-brand-600 bg-brand-50 text-brand-700'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {meta?.canSeeUnofficial && (
            <ToggleSwitch
              label="تراکنش رسمی (دارای مدرک)"
              checked={official}
              onChange={setOfficial}
            />
          )}
        </div>

        <div className="flex shrink-0 gap-3 border-t border-slate-100 p-5">
          <Button className="flex-1" disabled={!canSave || saving} onClick={save}>
            {saving ? 'در حال ذخیره...' : editing ? 'ذخیره' : 'ثبت'}
          </Button>
          <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
            لغو
          </Button>
        </div>
      </div>
    </Modal>
  );
}
