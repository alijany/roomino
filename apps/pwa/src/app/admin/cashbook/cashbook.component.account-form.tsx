"use client";

import {
  Button,
  CurrencyInput,
  Dropdown,
  Input,
  Modal,
  ToggleSwitch,
} from "@/ui/atoms";
import { IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useSaveCashAccount } from "./cashbook.api";
import { BankPicker } from "./cashbook.component.bank-picker";
import { ACCOUNT_TYPE_LABELS } from "./cashbook.constants";
import { CashAccount, CashAccountType } from "./cashbook.types";

const emptyForm = {
  name: "",
  type: "current" as CashAccountType,
  bankName: "",
  accountNumber: "",
  tasminoCode: "",
  openingBalance: 0,
  official: true,
  active: true,
  notes: "",
};

const label = (text: string) => (
  <label className="mb-2 block font-medium text-slate-700">{text}</label>
);

/** Adds an account (`'new'`) or edits one; closed when `account` is null. */
export function AccountFormModal({
  account,
  canSeeUnofficial,
  onClose,
  onSaved,
}: {
  account: CashAccount | "new" | null;
  canSeeUnofficial: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useSaveCashAccount();
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!account) return;
    setForm(
      account === "new"
        ? emptyForm
        : {
            name: account.name,
            type: account.type,
            bankName: account.bankName ?? "",
            accountNumber: account.accountNumber ?? "",
            tasminoCode: account.tasminoCode ?? "",
            openingBalance: Number(account.openingBalance),
            official: account.official,
            active: account.active,
            notes: account.notes ?? "",
          }
    );
  }, [account]);

  const submit = async () => {
    try {
      await save.submit({
        id: account && account !== "new" ? account.id : undefined,
        name: form.name.trim(),
        type: form.type,
        bankName: form.bankName.trim() || undefined,
        accountNumber: form.accountNumber.trim() || undefined,
        tasminoCode: form.tasminoCode.trim() || undefined,
        openingBalance: form.openingBalance,
        official: form.official,
        active: form.active,
        notes: form.notes.trim() || undefined,
      });
      toast.success("ذخیره شد");
      onClose();
      onSaved();
    } catch (error) {
      toast.error((error as Error)?.message ?? "ذخیره انجام نشد");
    }
  };

  return (
    <Modal
      isOpen={!!account}
      onClose={onClose}
      className="bg-white lg:min-w-[560px]"
    >
      <div className="flex max-h-[90vh] min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">
            {account === "new" ? "افزودن حساب" : "ویرایش حساب"}
          </h3>
          <Button variant="outline" className="!px-2" onClick={onClose}>
            <IconX className="size-5" />
          </Button>
        </div>
        <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="نام حساب"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <div>
              {label("نوع")}
              <Dropdown
                variant="outline"
                items={(
                  Object.keys(ACCOUNT_TYPE_LABELS) as CashAccountType[]
                ).map((value) => ({
                  label: ACCOUNT_TYPE_LABELS[value],
                  value,
                }))}
                value={form.type}
                onChange={(v) => {
                  if (v) setForm({ ...form, type: v });
                }}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <BankPicker
              value={form.bankName}
              onChange={(bankName) => setForm({ ...form, bankName })}
            />
            <Input
              label="شمارهٔ حساب یا چهار رقم آخر"
              dir="ltr"
              className="text-left"
              value={form.accountNumber}
              onChange={(e) =>
                setForm({ ...form, accountNumber: e.target.value })
              }
            />
          </div>

          <Input
            label="کد در تسمینو"
            dir="ltr"
            className="text-left"
            value={form.tasminoCode}
            onChange={(e) => setForm({ ...form, tasminoCode: e.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              {label("موجودی اول دوره (تومان)")}
              <CurrencyInput
                unit="toman"
                dir="ltr"
                className="text-left"
                value={form.openingBalance}
                onValueChange={(v) =>
                  setForm({ ...form, openingBalance: v ?? 0 })
                }
              />
            </div>
            <div>
              {label("نوع حساب از نظر مدرک")}
              <Dropdown
                variant="outline"
                disabled={!canSeeUnofficial}
                items={[
                  { label: "رسمی", value: true },
                  { label: "غیررسمی", value: false },
                ]}
                value={form.official}
                onChange={(v) => setForm({ ...form, official: v !== false })}
              />
            </div>
          </div>

          <Input
            label="توضیحات"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <ToggleSwitch
            label="فعال"
            checked={form.active}
            onChange={(v) => setForm({ ...form, active: v })}
          />
        </div>
        <div className="flex shrink-0 gap-3 border-t border-slate-100 p-5">
          <Button
            className="flex-1"
            disabled={!form.name.trim() || save.isLoading}
            onClick={submit}
          >
            ذخیره
          </Button>
          <Button
            variant="ghost"
            className="flex-1 bg-slate-100"
            onClick={onClose}
          >
            لغو
          </Button>
        </div>
      </div>
    </Modal>
  );
}
