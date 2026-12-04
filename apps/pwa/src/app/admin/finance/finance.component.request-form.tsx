'use client';

import { AttachButton, DROP_HINT, FileDropZone, Thumb } from '@/app/admin/cashbook/cashbook.component.attachments';
import { Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  MY_REQUESTS,
  useCreateRequest,
  useDeleteAttachment,
  useUpdateRequest,
  useUploadAttachment,
} from './finance.api';
import { CURRENCY_LABELS } from './finance.constants';
import { Currency, PaymentRequest } from './finance.types';

type Mode = 'image' | 'fields';
type Unit = 'toman' | 'rial' | Exclude<Currency, Currency.IRR>;

const UNITS: { label: string; value: Unit }[] = [
  { label: 'تومان', value: 'toman' },
  { label: 'ریال', value: 'rial' },
  ...Object.values(Currency)
    .filter((c): c is Exclude<Currency, Currency.IRR> => c !== Currency.IRR)
    .map((c) => ({ label: CURRENCY_LABELS[c], value: c })),
];

/** Raising a payable: a picture of the bill, or a few fields. */
export function RequestForm({
  onClose,
  onSaved,
  editing,
  base,
}: {
  onClose: () => void;
  onSaved: () => void;
  /** A payable to correct instead of raising a new one. */
  editing?: PaymentRequest;
  /** The API to write to; Finance's by default. */
  base?: string;
}) {
  const create = useCreateRequest(base);
  const upload = useUploadAttachment(base);
  const update = useUpdateRequest(base);
  const removeFile = useDeleteAttachment(base);
  const saving = create.isLoading || update.isLoading || upload.isLoading || removeFile.isLoading;
  const [kept, setKept] = useState(editing?.files ?? []);
  const [dropped, setDropped] = useState<number[]>([]);
  const initialAmount = Number(editing?.amountMinor) || null;

  // Personnel start by typing; Finance usually has the bill's picture. One
  // being edited opens the way it was entered.
  const [mode, setMode] = useState<Mode>(initialAmount || (!editing && base === MY_REQUESTS) ? 'fields' : 'image');
  const [title, setTitle] = useState(initialAmount ? editing?.title ?? '' : '');
  const [unit, setUnit] = useState<Unit>(
    editing && editing.currency !== Currency.IRR ? (editing.currency as Unit) : 'toman'
  );
  // Rial for toman/rial, hundredths for a foreign currency — what the API takes.
  const [amount, setAmount] = useState<number | null>(initialAmount);
  const [description, setDescription] = useState(editing?.description ?? '');
  const [accountName, setAccountName] = useState(editing?.accountName ?? '');
  const [accountNumber, setAccountNumber] = useState(editing?.accountNumber ?? '');
  const [official, setOfficial] = useState(editing?.official ?? false);
  const [files, setFiles] = useState<File[]>([]);

  const foreign = unit !== 'toman' && unit !== 'rial';
  const valid = mode === 'image' ? files.length + kept.length > 0 : title.trim().length > 0 && (amount ?? 0) > 0;
  const addFiles = (more: File[]) => setFiles((prev) => [...prev, ...more]);

  const save = async () => {
    if (!valid) return;
    try {
      const data = {
        description: description.trim() || undefined,
        official,
        ...(mode === 'fields'
          ? {
              title: title.trim(),
              amountMinor: amount as number,
              currency: foreign ? (unit as Currency) : Currency.IRR,
              accountName: accountName.trim() || undefined,
              accountNumber: accountNumber.trim() || undefined,
            }
          : {}),
      };
      const saved = editing ? await update.submit({ id: editing.id, data }) : await create.submit({ ...data, fileCount: files.length });
      if (editing) {
        for (const fileId of dropped) await removeFile.submit(fileId);
      }
      if (saved) {
        try {
          for (const file of files) await upload.submit({ id: saved.id, file });
        } catch (error) {
          toast.error((error as Error)?.message ?? 'ثبت شد، اما بارگذاری ضمیمه انجام نشد');
        }
      }
      toast.success(editing ? 'ذخیره شد' : 'درخواست ثبت شد');
      onSaved();
      onClose();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  const label = (text: string) => <label className="mb-2 block font-medium text-slate-700">{text}</label>;

  return (
    <Modal isOpen onClose={onClose} className="bg-white lg:min-w-[520px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">{editing ? 'ویرایش درخواست' : 'درخواست پرداخت'}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['image', 'تصویر'],
                ['fields', 'ورود دستی'],
              ] as const
            ).map(([value, text]) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  mode === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          {mode === 'fields' && (
            <>
              <Input
                label="عنوان"
                placeholder="مثلاً خرید لوازم اداری"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <div className="flex items-end gap-3">
                <div className="grow">
                  {foreign ? (
                    <Input
                      label="مبلغ"
                      type="number"
                      dir="ltr"
                      className="text-left"
                      value={amount ? amount / 100 : ''}
                      onChange={(e) => setAmount(e.target.value ? Math.round(Number(e.target.value) * 100) : null)}
                    />
                  ) : (
                    <CurrencyInput label="مبلغ" unit={unit} value={amount} onValueChange={setAmount} />
                  )}
                </div>
                <div className="w-32">
                  <Dropdown
                    items={UNITS}
                    value={unit}
                    onChange={(value) => {
                      const next = value as Unit;
                      // Rial-based and foreign amounts are not interchangeable.
                      if (foreign !== (next !== 'toman' && next !== 'rial')) setAmount(null);
                      setUnit(next);
                    }}
                    variant="outline"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="نام حساب" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
                <Input
                  label="شماره حساب"
                  placeholder="شماره حساب، شبا یا کارت"
                  dir="ltr"
                  className="text-left"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                />
              </div>
            </>
          )}

          {kept.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {kept.map((file) => (
                <li key={file.id} className="flex items-center gap-1">
                  <Thumb url={file.url} mime={file.mimeType} />
                  <button
                    type="button"
                    aria-label="حذف فایل"
                    className="text-slate-400 hover:text-rose-500"
                    onClick={() => {
                      setKept((prev) => prev.filter((f) => f.id !== file.id));
                      setDropped((prev) => [...prev, file.id]);
                    }}
                  >
                    <IconX className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {mode === 'image' && (
            <FileDropZone onFiles={addFiles} className="rounded-xl border border-dashed border-slate-300">
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <span className="text-sm text-slate-400">{DROP_HINT}</span>
                <AttachButton onFiles={addFiles} />
              </div>
              {files.length > 0 && (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {files.map((file, i) => (
                    <li key={`${file.name}-${i}`} className="flex items-center gap-3 px-4 py-2 text-sm">
                      <Thumb file={file} mime={file.type} />
                      <span className="min-w-0 flex-1 truncate text-slate-700">{file.name}</span>
                      <button
                        type="button"
                        aria-label="برداشتن"
                        className="text-slate-400 hover:text-rose-500"
                        onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                      >
                        <IconX className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </FileDropZone>
          )}

          <div>
            {label('توضیحات')}
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">اگر باید به‌صورت رسمی پرداخت شود، روشن کنید.</span>
            <ToggleSwitch
              size="sm"
              label="رسمی"
              labelClass="text-sm"
              onColor="bg-emerald-500"
              checked={official}
              onChange={setOfficial}
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-100 px-5 py-3">
          <Button className="w-full" disabled={!valid || saving} onClick={save}>
            {saving ? 'در حال ذخیره...' : editing ? 'ذخیره' : 'ثبت'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
