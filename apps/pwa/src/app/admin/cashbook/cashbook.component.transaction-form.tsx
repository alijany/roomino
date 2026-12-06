'use client';

import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import { IconInfoCircle, IconX } from '@tabler/icons-react';
import { format } from 'date-fns-jalali';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCashMeta,
  useCreateCashTransaction,
  useRemoveCashTag,
  useSaveCashTag,
  useUpdateCashTransaction,
  useUploadCashAttachment,
} from './cashbook.api';
import { AttachButton, DROP_HINT, FileDropZone, Thumb, TransactionAttachments } from './cashbook.component.attachments';
import { CategoryPicker } from './cashbook.component.category-picker';
import { MultiPicker } from './cashbook.component.multi-picker';
import { TagPicker } from './cashbook.component.tag-picker';
import { KIND_LABELS, MONTH_NAMES } from './cashbook.constants';
import { CashKind, CashTag, CashTransaction } from './cashbook.types';
import { fromApiDate, plainNumber, sameName, toApiDate } from './cashbook.util';

const KINDS: CashKind[] = ['out', 'in', 'transfer'];
const KIND_TEXT: Record<CashKind, string> = { out: 'text-slate-800', in: 'text-emerald-600', transfer: 'text-sky-700' };
const SAVE_HINT = 'اطلاعات مالی این شخص برای دفعه‌های بعد می‌ماند.';

/** Add a payment, a receipt or a transfer between the company's accounts. */
export function TransactionForm({
  isOpen,
  onClose,
  onSaved,
  initialKind = 'out',
  initialAccountId,
  editing,
  prefill,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (savedId?: number, settles?: boolean) => void;
  initialKind?: CashKind;
  /** The account a new entry starts on. */
  initialAccountId?: number;
  /** A transaction to correct instead of adding a new one. */
  editing?: CashTransaction | null;
  /** Starting values for a new entry, and the pictures to read them from. */
  prefill?: {
    amount?: number;
    description?: string;
    /** Who the request says to pay, and where. */
    payeeName?: string;
    accountNumber?: string;
    /** Set when the request is to go through the official books. */
    official?: boolean;
    /** The request being paid; shown in its own tab beside the form. */
    request?: ReactNode;
    /**
     * Paying a request: offers «this finishes it». `due` is what is left of it
     * in rial, when known, and decides whether that starts ticked.
     */
    settle?: { due?: number };
  };
}) {
  const { data: meta, refresh: refreshMeta } = useCashMeta();
  const saveTag = useSaveCashTag();
  const removeTag = useRemoveCashTag();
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
  // Off: most typed names are paid once and need not be kept.
  const [saveCounterparty, setSaveCounterparty] = useState(false);
  // null until chosen here or taken from the counterparty.
  const [officialPicked, setOfficialPicked] = useState<boolean | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [nationalId, setNationalId] = useState('');
  // What the picked counterparty filled in, so switching does not carry it over.
  const filled = useRef({ accountNumber: '', nationalId: '' });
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
      setCounterpartyName(editing.payeeName ?? '');
      setSaveCounterparty(false);
      setOfficialPicked(editing.official);
      setAccountNumber(editing.accountNumber ?? '');
      setNationalId(editing.nationalId ?? '');
      filled.current = { accountNumber: '', nationalId: '' };
      setDescription(editing.description ?? '');
      setReference(editing.reference ?? '');
      setTagIds(editing.tags.map((t) => t.id));
      setPeriodMonth(editing.periodMonth);
    } else {
      setKind(initialKind);
      if (initialAccountId) setAccountId(initialAccountId);
      if (prefill) {
        setAmount(prefill.amount ?? null);
        setDescription(prefill.description ?? '');
        setAccountNumber(prefill.accountNumber ?? '');
        setOfficialPicked(prefill.official ? true : null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialKind, initialAccountId, editing?.id]);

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
  const tags = useMemo(() => meta?.tags.filter((t) => t.active || tagIds.includes(t.id)) ?? [], [meta, tagIds]);

  /** The server hands back the existing tag when the name is already one. */
  const addTag = async (name: string) => {
    try {
      const tag = (await saveTag.submit({ name })) as CashTag | undefined;
      if (!tag) return;
      await refreshMeta();
      setTagIds((ids) => (ids.includes(tag.id) ? ids : [...ids, tag.id]));
    } catch (error) {
      toast.error((error as Error)?.message ?? 'برچسب اضافه نشد');
    }
  };

  const renameTag = async (id: number, name: string) => {
    try {
      await saveTag.submit({ id, name });
      await refreshMeta();
      return true;
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره انجام نشد');
      return false;
    }
  };

  const dropTag = async (id: number) => {
    try {
      await removeTag.submit(id);
      setTagIds((ids) => ids.filter((tagId) => tagId !== id));
      await refreshMeta();
      return true;
    } catch (error) {
      toast.error((error as Error)?.message ?? 'حذف انجام نشد');
      return false;
    }
  };

  const reset = () => {
    setAmount(null);
    setCategoryId(null);
    setCounterpartyId(null);
    setCounterpartyName('');
    setSaveCounterparty(false);
    setOfficialPicked(null);
    setAccountNumber('');
    setNationalId('');
    filled.current = { accountNumber: '', nationalId: '' };
    setDescription('');
    setReference('');
    setTagIds([]);
    setPeriodMonth(null);
    setPending([]);
  };

  const transfer = kind === 'transfer';
  const receipt = kind === 'in';
  const canSeeUnofficial = !!meta?.canSeeUnofficial;
  // A transaction on an unofficial account is itself unofficial.
  const unofficialAccount = accounts.find((a) => a.id === accountId)?.official === false;
  // A new one starts unofficial; whoever may not record those stays official.
  // A receipt takes its account's standing; there is no choice to make.
  const official = !unofficialAccount && (receipt ? editing?.official ?? true : officialPicked ?? editing?.official ?? !canSeeUnofficial);

  /** Fills the payment details from the picked counterparty, where it has them. */
  const fillFrom = (id: number | null) => {
    const found = meta?.counterparties.find((c) => c.id === id);
    const next = { accountNumber: found?.accountNumber ?? '', nationalId: found?.nationalId ?? '' };
    const previous = filled.current;
    // The number on the request being paid is not replaced by the stored one.
    setAccountNumber(
      (now) => prefill?.accountNumber || next.accountNumber || (now === previous.accountNumber ? '' : now)
    );
    setNationalId((now) => next.nationalId || (now === previous.nationalId ? '' : now));
    filled.current = next;
    setOfficialPicked(prefill?.official ? true : found && canSeeUnofficial ? found.official : null);
  };

  // Paying a request: only the same account number picks a counterparty by
  // itself — a shared name may be someone else.
  const matched = useRef(false);
  useEffect(() => {
    if (!isOpen) matched.current = false;
    if (!isOpen || editing || !meta || matched.current) return;
    matched.current = true;
    const number = plainNumber(prefill?.accountNumber);
    const found = number
      ? meta.counterparties.find((c) => c.active && plainNumber(c.accountNumber) === number)
      : undefined;
    if (found) {
      setCounterpartyId(found.id);
      setCounterpartyName('');
      setNationalId(found.nationalId ?? '');
      filled.current = { accountNumber: '', nationalId: found.nationalId ?? '' };
      setOfficialPicked(prefill?.official ? true : meta.canSeeUnofficial ? found.official : null);
    } else if (prefill?.payeeName?.trim()) {
      setCounterpartyId(null);
      setCounterpartyName(prefill.payeeName.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, meta]);

  const namesake = counterpartyName
    ? meta?.counterparties.find((c) => c.active && sameName(c.name, counterpartyName))
    : undefined;
  const picked = meta?.counterparties.find((c) => c.id === counterpartyId);
  const stored = plainNumber((picked ?? namesake)?.accountNumber);
  const differs = !!stored && !!plainNumber(accountNumber) && stored !== plainNumber(accountNumber);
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
        saveCounterparty: !counterpartyId && counterpartyName.trim() ? saveCounterparty : undefined,
        accountNumber: transfer || receipt ? undefined : accountNumber.trim() || undefined,
        nationalId: transfer || receipt ? undefined : nationalId.trim() || undefined,
        periodMonth: periodMonth ?? undefined,
        description: description.trim() || undefined,
        reference: reference.trim() || undefined,
        official,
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

  const dateMonth = Number(format(date, 'M'));
  const otherPeriod = periodMonth !== null && periodMonth !== dateMonth;
  const label = (text: string) => <label className="mb-2 block font-medium text-slate-700">{text}</label>;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="bg-white lg:min-w-[680px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-lg font-bold text-slate-800">{editing ? 'ویرایش تراکنش' : 'ثبت تراکنش'}</h3>
            {!prefill?.request && (
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {KINDS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      if (value === kind) return;
                      setKind(value);
                      setCategoryId(null);
                    }}
                    className={`rounded-lg px-3 py-1 text-sm font-medium transition ${
                      kind !== value ? 'text-slate-500' : `bg-white shadow-card ${KIND_TEXT[value]}`
                    }`}
                  >
                    {KIND_LABELS[value]}
                  </button>
                ))}
              </div>
            )}
          </div>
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
          ) : null}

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
                      fillFrom(id ?? null);
                    }}
                    onCreate={(name) => {
                      fillFrom(null);
                      setCounterpartyId(null);
                      setCounterpartyName(name);
                    }}
                  />
                  {namesake && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-amber-600">
                      طرف حسابی با همین نام هست
                      <button
                        type="button"
                        className="font-medium underline"
                        onClick={() => {
                          setCounterpartyId(namesake.id);
                          setCounterpartyName('');
                          fillFrom(namesake.id);
                        }}
                      >
                        انتخاب
                      </button>
                    </div>
                  )}
                  {counterpartyName && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                      <label className="flex items-center gap-2">
                        <ToggleSwitch
                          size="sm"
                          checked={saveCounterparty}
                          onChange={() => setSaveCounterparty((on) => !on)}
                        />
                        در طرف حساب‌ها ذخیره شود
                      </label>
                      {/* Focusable, so a tap shows the tip where there is no hover. */}
                      <span tabIndex={0} aria-label={SAVE_HINT} className="group relative flex text-slate-400">
                        <IconInfoCircle className="size-4" />
                        <span
                          role="tooltip"
                          className="pointer-events-none invisible absolute bottom-full left-1/2 z-20 mb-1.5 w-max max-w-60 -translate-x-1/2 rounded-lg bg-slate-800 px-2.5 py-1.5 text-center text-white group-hover:visible group-focus:visible"
                        >
                          {SAVE_HINT}
                        </span>
                      </span>
                    </div>
                  )}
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

            {!transfer && !receipt && (
              <div className="grid items-start gap-4 sm:grid-cols-[auto_1fr_11rem]">
                <div>
                  {label('نوع پرداخت')}
                  <div className="flex h-11 items-center">
                    <ToggleSwitch
                      size="sm"
                      label={official ? 'رسمی' : 'غیررسمی'}
                      labelClass="text-sm w-14"
                      onColor="bg-emerald-500"
                      disabled={!canSeeUnofficial || unofficialAccount}
                      checked={official}
                      onChange={setOfficialPicked}
                    />
                  </div>
                </div>
                <div>
                  {label('شماره حساب')}
                  <Input
                    dir="ltr"
                    className="text-left"
                    maxLength={34}
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                  />
                  {differs && <p className="mt-1 text-xs text-amber-600">با حساب ذخیره‌شدهٔ این شخص فرق دارد</p>}
                </div>
                <div>
                  {label('کد / شناسه ملی')}
                  <Input
                    dir="ltr"
                    className="text-left"
                    maxLength={20}
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="grid items-start gap-4 sm:grid-cols-[1fr_14rem]">
              <div>
                {label('شرح')}
                <Input value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div>
                {label('شماره پیگیری / فاکتور')}
                <Input
                  dir="ltr"
                  className="text-left"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <DatePickerField label="تاریخ" hideLabel value={date} onSelect={setDate} className="gap-2" />
              <div className="w-40">
                <Dropdown
                  size="sm"
                  items={[
                    { label: `مربوط به ${MONTH_NAMES[dateMonth - 1]}`, value: null },
                    ...MONTH_NAMES.map((name, i) => ({ label: `مربوط به ${name}`, value: i + 1 })).filter(
                      (item) => item.value !== dateMonth || periodMonth === dateMonth
                    ),
                  ]}
                  value={periodMonth}
                  onChange={setPeriodMonth}
                  variant="outline"
                  buttonClassName={otherPeriod ? '!border-amber-400 !bg-amber-50 !text-amber-700' : undefined}
                />
              </div>
            </div>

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

            {prefill?.settle && (
              <ToggleSwitch
                size="sm"
                label="تسویهٔ کامل درخواست"
                labelClass="text-sm"
                onColor="bg-emerald-500"
                checked={settles}
                onChange={setSettlesPicked}
                // The switch lays out reversed, so «end» is the right-hand side.
                className="justify-end"
              />
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
          <div className="min-w-48 flex-1">
            <TagPicker
              tags={tags}
              value={tagIds}
              onChange={setTagIds}
              onCreate={addTag}
              onRename={renameTag}
              onRemove={dropTag}
            />
          </div>
          <Button className="min-h-11 min-w-52 grow text-base sm:grow-0" disabled={!canSave || saving} onClick={save}>
            {saving ? 'در حال ذخیره...' : editing ? 'ذخیره' : 'ثبت'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
