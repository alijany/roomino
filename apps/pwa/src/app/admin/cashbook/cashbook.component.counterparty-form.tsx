'use client';

import { Button, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { IconX } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useSaveCashCounterparty } from './cashbook.api';
import { BankPicker } from './cashbook.component.bank-picker';
import { } from './cashbook.constants';
import { CashCounterparty } from './cashbook.types';

const empty = {
  name: '',
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  phone: '',
  nationalId: '',
  insuranceWorkshopCode: '',
  notes: '',
  official: false,
  active: true,
};

const label = (text: string) => <label className="mb-2 block font-medium text-slate-700">{text}</label>;
const ltr = { dir: 'ltr', className: 'text-left' } as const;

/** Adds or edits a counterparty. Only the name is needed; the rest is for when it is known. */
export function CounterpartyFormModal({
  counterparty,
  canSeeUnofficial,
  onClose,
  onSaved,
}: {
  counterparty: CashCounterparty | 'new' | null;
  canSeeUnofficial: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useSaveCashCounterparty();
  const [form, setForm] = useState(empty);

  useEffect(() => {
    if (!counterparty) return;
    setForm(
      counterparty === 'new'
        ? empty
        : {
            name: counterparty.name,
            bankName: counterparty.bankName ?? '',
            accountHolder: counterparty.accountHolder ?? '',
            accountNumber: counterparty.accountNumber ?? '',
            phone: counterparty.phone ?? '',
            nationalId: counterparty.nationalId ?? '',
            insuranceWorkshopCode: counterparty.insuranceWorkshopCode ?? '',
            notes: counterparty.notes ?? '',
            official: counterparty.official,
            active: counterparty.active,
          },
    );
  }, [counterparty]);

  const submit = async () => {
    try {
      await save.submit({
        id: counterparty && counterparty !== 'new' ? counterparty.id : undefined,
        name: form.name.trim(),
        bankName: form.bankName.trim(),
        accountHolder: form.accountHolder.trim(),
        accountNumber: form.accountNumber.trim(),
        phone: form.phone.trim(),
        nationalId: form.nationalId.trim(),
        insuranceWorkshopCode: form.insuranceWorkshopCode.trim(),
        notes: form.notes.trim(),
        // Only those who may see unofficial entries can change it; for the rest the server's default stands.
        official: canSeeUnofficial ? form.official : undefined,
        active: form.active,
      });
      toast.success('ذخیره شد');
      onClose();
      onSaved();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره انجام نشد');
    }
  };

  return (
    <Modal isOpen={!!counterparty} onClose={onClose} className="bg-white lg:min-w-[600px]">
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">
            {counterparty === 'new' ? 'افزودن طرف‌حساب' : 'ویرایش طرف‌حساب'}
          </h3>
          <Button variant="outline" className="!px-2" onClick={onClose} aria-label="بستن">
            <IconX className="size-5" />
          </Button>
        </div>

        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <div className="grid items-start gap-4 sm:grid-cols-[1fr_11rem]">
            <div>
              {label('نام')}
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              {label('رسمی / غیررسمی')}
              <Dropdown
                variant="outline"
                disabled={!canSeeUnofficial}
                items={[
                  { label: 'رسمی', value: true },
                  { label: 'غیررسمی', value: false },
                ]}
                value={form.official}
                onChange={(v) => setForm({ ...form, official: v !== false })}
              />
            </div>
          </div>

          <div>
            {label('شماره حساب / شبا / کارت')}
            <Input
              {...ltr}
              maxLength={34}
              value={form.accountNumber}
              onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
            />
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-2">
            <BankPicker value={form.bankName} onChange={(bankName) => setForm({ ...form, bankName })} />
            <div>
              {label('نام صاحب حساب')}
              <Input value={form.accountHolder} onChange={(e) => setForm({ ...form, accountHolder: e.target.value })} />
            </div>
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div>
              {label('تلفن')}
              <Input {...ltr} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              {label('کد ملی / شناسهٔ ملی')}
              <Input {...ltr} value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
            </div>
          </div>

          <div>
            {label('کد کارگاهی بیمه')}
            <Input
              {...ltr}
              maxLength={20}
              value={form.insuranceWorkshopCode}
              onChange={(e) => setForm({ ...form, insuranceWorkshopCode: e.target.value })}
            />
          </div>

          <div>
            {label('توضیحات')}
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <ToggleSwitch label="فعال" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-100 px-5 py-3">
          <Button className="min-w-40" disabled={!form.name.trim() || save.isLoading} onClick={submit}>
            ذخیره
          </Button>
        </div>
      </div>
    </Modal>
  );
}
