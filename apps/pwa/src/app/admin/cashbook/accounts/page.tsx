'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { Badge, Button, CurrencyInput, Dropdown, Input, Modal, ToggleSwitch } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { IconBuildingBank, IconPencil, IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useCashMeta, useSaveCashAccount } from '../cashbook.api';
import { BankPicker } from '../cashbook.component.bank-picker';
import { ACCOUNT_TYPE_LABELS } from '../cashbook.constants';
import { CashAccount, CashAccountType } from '../cashbook.types';

const emptyForm = {
  name: '',
  type: 'current' as CashAccountType,
  bankName: '',
  accountNumber: '',
  tasminoCode: '',
  openingBalance: 0,
  official: true,
  active: true,
  notes: '',
};

const label = (text: string) => <label className="mb-2 block font-medium text-slate-700">{text}</label>;

export default function CashbookAccountsPage() {
  const meta = useCashMeta();
  const save = useSaveCashAccount();
  const [editing, setEditing] = useState<CashAccount | 'new' | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [text, setText] = useState('');
  const [type, setType] = useState<CashAccountType | null>(null);
  const [official, setOfficial] = useState<boolean | null>(null);

  const canSeeUnofficial = !!meta.data?.canSeeUnofficial;

  const rows = useMemo(() => {
    const term = text.trim();
    return (meta.data?.accounts ?? [])
      .filter((a) => !type || a.type === type)
      .filter((a) => official === null || a.official === official)
      .filter(
        (a) =>
          !term ||
          a.name.includes(term) ||
          (a.bankName ?? '').includes(term) ||
          (a.accountNumber ?? '').includes(term) ||
          (a.tasminoCode ?? '') === term,
      );
  }, [meta.data, text, type, official]);

  const open = (account: CashAccount | 'new') => {
    setEditing(account);
    setForm(
      account === 'new'
        ? emptyForm
        : {
            name: account.name,
            type: account.type,
            bankName: account.bankName ?? '',
            accountNumber: account.accountNumber ?? '',
            tasminoCode: account.tasminoCode ?? '',
            openingBalance: Number(account.openingBalance),
            official: account.official,
            active: account.active,
            notes: account.notes ?? '',
          },
    );
  };

  const submit = async () => {
    try {
      await save.submit({
        id: editing && editing !== 'new' ? editing.id : undefined,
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
      toast.success('ذخیره شد');
      setEditing(null);
      meta.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره انجام نشد');
    }
  };

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookAccounts.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconBuildingBank className="size-6" />}
            title="حساب‌ها"
            subtitle="حساب‌های بانکی، سپرده‌ها، صندوق و تنخواه"
            actions={
              <Button className="gap-2" onClick={() => open('new')}>
                <IconPlus className="size-4" />
                افزودن حساب
              </Button>
            }
          />

          <Panel className="grow gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-52 flex-1 sm:max-w-sm">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در نام، بانک، شماره و کد"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
              <div className="w-44">
                <Dropdown
                  variant="outline"
                  size="sm"
                  placeholder="همه نوع‌ها"
                  items={[
                    { label: 'همه نوع‌ها', value: null },
                    ...(Object.keys(ACCOUNT_TYPE_LABELS) as CashAccountType[]).map((v) => ({
                      label: ACCOUNT_TYPE_LABELS[v],
                      value: v,
                    })),
                  ]}
                  value={type}
                  onChange={setType}
                />
              </div>
              {canSeeUnofficial && (
                <div className="w-40">
                  <Dropdown
                    variant="outline"
                    size="sm"
                    placeholder="رسمی و غیررسمی"
                    items={[
                      { label: 'رسمی و غیررسمی', value: null },
                      { label: 'فقط رسمی', value: true },
                      { label: 'فقط غیررسمی', value: false },
                    ]}
                    value={official}
                    onChange={setOfficial}
                  />
                </div>
              )}
            </div>

            <div className="overflow-auto">
              <DataView
                data={meta.data}
                error={meta.error}
                isLoading={meta.isLoading}
                isEmpty={() => !rows.length}
                emptyMessage="حسابی پیدا نشد."
                onRetry={meta.refresh}
              >
                <Table
                  rows={rows}
                  rowKey={(a) => a.id}
                  columns={[
                    {
                      key: 'name',
                      header: 'عنوان حساب',
                      render: (a) => (
                        <div>
                          <Link href={`/admin/cashbook/accounts/${a.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                            {a.name}
                          </Link>
                          {(a.bankName || a.accountNumber) && (
                            <div className="mt-0.5 text-xs font-normal text-slate-400">
                              {[a.bankName, a.accountNumber].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      ),
                    },
                    { key: 'type', header: 'نوع', render: (a) => ACCOUNT_TYPE_LABELS[a.type] },
                    {
                      key: 'official',
                      header: 'رسمی | غیررسمی',
                      render: (a) => (
                        <Badge tone={a.official ? 'success' : 'warning'}>{a.official ? 'رسمی' : 'غیررسمی'}</Badge>
                      ),
                    },
                    {
                      key: 'active',
                      header: 'وضعیت',
                      render: (a) => <Badge tone={a.active ? 'success' : 'muted'}>{a.active ? 'فعال' : 'غیرفعال'}</Badge>,
                    },
                    {
                      key: 'actions',
                      header: '',
                      render: (a) => (
                        <Button variant="outline" size="sm" className="!px-2" onClick={() => open(a)} aria-label="ویرایش">
                          <IconPencil className="size-4" />
                        </Button>
                      ),
                    },
                  ]}
                />
              </DataView>
            </div>
          </Panel>
        </div>

        <Modal isOpen={!!editing} onClose={() => setEditing(null)} className="bg-white lg:min-w-[560px]">
          <div className="flex max-h-[90vh] min-h-0 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-5">
              <h3 className="text-lg font-bold text-slate-800">{editing === 'new' ? 'افزودن حساب' : 'ویرایش حساب'}</h3>
              <Button variant="outline" className="!px-2" onClick={() => setEditing(null)}>
                <IconX className="size-5" />
              </Button>
            </div>
            <div className="min-h-0 grow space-y-4 overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="نام حساب" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <div>
                  {label('نوع')}
                  <Dropdown
                    variant="outline"
                    items={(Object.keys(ACCOUNT_TYPE_LABELS) as CashAccountType[]).map((value) => ({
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
                <BankPicker value={form.bankName} onChange={(bankName) => setForm({ ...form, bankName })} />
                <Input
                  label="شمارهٔ حساب یا چهار رقم آخر"
                  dir="ltr"
                  className="text-left"
                  value={form.accountNumber}
                  onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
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
                  {label('موجودی اول دوره (تومان)')}
                  <CurrencyInput
                    unit="toman"
                    dir="ltr"
                    className="text-left"
                    value={form.openingBalance}
                    onValueChange={(v) => setForm({ ...form, openingBalance: v ?? 0 })}
                  />
                </div>
                <div>
                  {label('نوع حساب از نظر مدرک')}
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

              <Input
                label="توضیحات"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <ToggleSwitch label="فعال" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
            </div>
            <div className="flex shrink-0 gap-3 border-t border-slate-100 p-5">
              <Button className="flex-1" disabled={!form.name.trim() || save.isLoading} onClick={submit}>
                ذخیره
              </Button>
              <Button variant="ghost" className="flex-1 bg-slate-100" onClick={() => setEditing(null)}>
                لغو
              </Button>
            </div>
          </div>
        </Modal>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
