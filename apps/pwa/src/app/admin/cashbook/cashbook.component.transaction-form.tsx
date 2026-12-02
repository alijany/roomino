'use client';

import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import { IconX } from '@tabler/icons-react';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCashMeta,
  useCreateCashTransaction,
  useUpdateCashTransaction,
  useUploadCashAttachment,
} from './cashbook.api';
import { AttachButton, DROP_HINT, FileDropZone, Thumb, TransactionAttachments } from './cashbook.component.attachments';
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
  prefill,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (savedId?: number, settles?: boolean) => void;
  initialKind?: CashKind;
  /** A transaction to correct instead of adding a new one. */
  editing?: CashTransaction | null;
  /** Starting values for a new entry, and the pictures to read them from. */
  prefill?: {
    amount?: number;
    description?: string;
    /** The request being paid; shown in its own tab beside the form. */
    request?: ReactNode;
    /**
     * Paying a request: offers «this finishes it». `due` is what is left of it
     * in rial, when known, and decides whether that starts ticked.
     */
    settle?: { due?: number };
  };
}) {
  const { data: meta } = useCashMeta();
  const create = useCreateCashTransaction();
  const update = useUpdateCashTransaction();
  const uploadFile = useUploadCashAttachment();
  const saving = create.isLoading || update.isLoading || uploadFile.isLoading;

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
  const [pending, setPending] = useState<File[]>([]);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [periodMonth, setPeriodMonth] = useState<number | null>(null);
  const [settlesPicked, setSettlesPicked] = useState<boolean | null>(null);
  const [showRequest, setShowRequest] = useState(false);
  const due = prefill?.settle?.due;
  const settles = settlesPicked ?? (due === undefined || (amount ?? 0) >= due);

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
      setTagIds(editing.tags.map((t) => t.id));
      setPeriodMonth(editing.periodMonth);
    } else {
      setKind(initialKind);
      if (prefill) {
        setAmount(prefill.amount ?? null);
        setDescription(prefill.description ?? '');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialKind, editing?.id]);

  const accounts = useMemo(() => meta?.accounts.filter((a) => a.active) ?? [], [meta]);
  const accountOptions = useMemo(
    () =>
      accounts.map((a) => ({
        id: a.id,
        label: a.name,
        keywords: a.bankName ?? '',
      })),
    [accounts]
  );
  const categories = useMemo(
    () => meta?.categories.filter((c) => c.active && c.direction === kind) ?? [],
    [meta, kind]
  );
  const counterpartyOptions = useMemo(() => {
    const list = (meta?.counterparties ?? []).filter((c) => c.active).map((c) => ({ id: c.id, label: c.name }));
    // A person typed in but not saved yet shows as the current choice.
    return counterpartyName ? [{ id: -1, label: counterpartyName }, ...list] : list;
  }, [meta, counterpartyName]);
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
    setPending([]);
  };

  const transfer = kind === 'transfer';
  const canSave = !!amount && !!accountId && (transfer ? !!toAccountId && toAccountId !== accountId : !!categoryId);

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
        // A transaction on an unofficial account is itself unofficial.
        official: accounts.find((a) => a.id === accountId)?.official ?? editing?.official ?? true,
        tagIds,
      };
      let savedId = editing?.id;
      if (editing) await update.submit({ id: editing.id, body });
      else savedId = ((await create.submit(body)) as CashTransaction | undefined)?.id;
      if (savedId && pending.length) {
        try {
          for (const file of pending) await uploadFile.submit({ id: savedId, file });
        } catch (error) {
          toast.error((error as Error)?.message ?? 'ثبت شد، اما بارگذاری ضمیمه انجام نشد');
        }
      }
      toast.success(editing ? 'ذخیره شد' : 'ثبت شد');
      if (!editing) reset();
      onSaved(savedId, settles);
      onClose();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره انجام نشد');
    }
  };

  const label = (text: string) => <label className="mb-2 block font-medium text-slate-700">{text}</label>;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="bg-white lg:min-w-[680px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">{editing ? 'ویرایش تراکنش' : 'ثبت تراکنش'}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          {prefill?.request ? (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  [false, 'پرداخت'],
                  [true, 'درخواست پرداخت'],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => setShowRequest(value)}
                  className={`rounded-lg py-2 text-sm font-medium transition ${
                    showRequest === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          ) : (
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
          )}

          {showRequest && prefill?.request}

          {/* Hidden rather than removed, so what was typed stays. */}
          <div className={showRequest ? 'hidden' : 'space-y-4'}>
            <div className="flex flex-wrap items-start gap-4">
              {!transfer && (
                <div className="min-w-48 flex-1">
                  {label('طرف حساب')}
                  <MultiPicker
                    single
                    tall
                    clearable
                    placeholder="جستجو یا افزودن طرف حساب"
                    searchPlaceholder="نام را بنویسید"
                    options={counterpartyOptions}
                    value={counterpartyId ? [counterpartyId] : counterpartyName ? [-1] : []}
                    onChange={([id]) => {
                      if (id === -1) return;
                      setCounterpartyId(id ?? null);
                      setCounterpartyName('');
                    }}
                    onCreate={(name) => {
                      setCounterpartyId(null);
                      setCounterpartyName(name);
                    }}
                  />
                </div>
              )}
              <div className={transfer ? 'w-full sm:w-60' : 'w-60 shrink-0'}>
                {label('مبلغ (تومان)')}
                <CurrencyInput unit="toman" value={amount} onValueChange={setAmount} dir="ltr" className="text-left" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                {label(transfer ? 'از حساب' : kind === 'in' ? 'واریز به حساب' : 'پرداخت از حساب')}
                <MultiPicker
                  single
                  tall
                  placeholder="انتخاب حساب"
                  searchPlaceholder="جستجوی حساب"
                  options={accountOptions}
                  value={accountId ? [accountId] : []}
                  onChange={([id]) => setAccountId(id ?? null)}
                />
              </div>
              {transfer ? (
                <div>
                  {label('به حساب')}
                  <MultiPicker
                    single
                    tall
                    placeholder="انتخاب حساب"
                    searchPlaceholder="جستجوی حساب"
                    options={accountOptions.filter((o) => o.id !== accountId)}
                    value={toAccountId ? [toAccountId] : []}
                    onChange={([id]) => setToAccountId(id ?? null)}
                  />
                </div>
              ) : (
                <div>
                  {label('سرفصل')}
                  <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} />
                </div>
              )}
            </div>

            <div className="grid items-start gap-4 sm:grid-cols-3">
              <div>
                {label('شماره پیگیری / فاکتور')}
                <Input
                  dir="ltr"
                  className="text-left"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <div>
                {label('تاریخ')}
                <DatePickerField
                  label="تاریخ"
                  hideLabel
                  value={date}
                  onSelect={setDate}
                  className="w-full justify-center gap-2"
                />
              </div>
              <div>
                {label('مربوط به ماه')}
                <Dropdown
                  items={[
                    { label: 'همان ماه تاریخ', value: null },
                    ...MONTH_NAMES.map((name, i) => ({
                      label: name,
                      value: i + 1,
                    })),
                  ]}
                  value={periodMonth}
                  onChange={setPeriodMonth}
                  variant="outline"
                />
              </div>
            </div>

            <div>
              {label('شرح')}
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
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
                        onClick={() => setTagIds(on ? tagIds.filter((id) => id !== tag.id) : [...tagIds, tag.id])}
                        className={`rounded-full border px-3 py-1 text-sm transition ${
                          on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {editing ? (
              <TransactionAttachments transactionId={editing.id} />
            ) : (
              <FileDropZone
                onFiles={(files) => setPending((prev) => [...prev, ...files])}
                className="rounded-xl border border-slate-100"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-2">
                  <span className="text-xs text-slate-400">
                    ضمیمه‌ها
                    {pending.length ? ` (${pending.length.toLocaleString('fa-IR')})` : ''}
                  </span>
                  <AttachButton onFiles={(files) => setPending((prev) => [...prev, ...files])} />
                </div>
                {pending.length > 0 && (
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {pending.map((file, i) => (
                      <li key={`${file.name}-${i}`} className="flex items-center gap-3 px-4 py-2 text-sm">
                        <Thumb file={file} mime={file.type} />
                        <span className="min-w-0 flex-1 truncate text-slate-700">{file.name}</span>
                        <button
                          type="button"
                          aria-label="برداشتن"
                          className="text-slate-400 hover:text-rose-500"
                          onClick={() => setPending((prev) => prev.filter((_, j) => j !== i))}
                        >
                          <IconX className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {pending.length === 0 && (
                  <div className="border-t border-slate-100 px-4 py-3 text-sm text-slate-400">{DROP_HINT}</div>
                )}
              </FileDropZone>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
          {prefill?.settle && (
            <ToggleSwitch
              size="sm"
              label="تسویهٔ کامل درخواست"
              labelClass="text-sm"
              onColor="bg-emerald-500"
              checked={settles}
              onChange={setSettlesPicked}
            />
          )}
          <Button className={prefill?.settle ? 'min-w-40' : 'w-full'} disabled={!canSave || saving} onClick={save}>
            {saving ? 'در حال ذخیره...' : editing ? 'ذخیره' : 'ثبت'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
