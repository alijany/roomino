'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Button, CurrencyInput, Dropdown, Input, Modal } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { DatePickerField } from '@/ui/molecules/date-picker-field';
import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { IconArrowBarToUp, IconBuildingBank, IconCheck, IconChevronDown, IconChevronUp, IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { confirmCashBalance, useCashBalances, useCashMeta, useReconcileCashAccount, useReorderCashAccounts } from '../cashbook.api';
import { AccountActions } from '../cashbook.component.account-actions';
import { DifferenceBadge } from '../cashbook.component.difference';
import { AccountFormModal } from '../cashbook.component.account-form';
import { ACCOUNT_TYPE_LABELS } from '../cashbook.constants';
import { CashAccount, CashAccountType, CashBalance } from '../cashbook.types';
import { jalaliDate, toApiDate } from '../cashbook.util';

/** Records what the bank shows for an account on a day; defaults to yesterday. */
function BankBalanceModal({ account, onClose, onDone }: { account: CashAccount | null; onClose: () => void; onDone: () => void }) {
  const reconcile = useReconcileCashAccount(account?.id ?? 0);
  const [date, setDate] = useState(() => new Date(Date.now() - 24 * 3600 * 1000));
  const [bank, setBank] = useState<number | null>(null);

  const submit = async () => {
    if (bank === null) return;
    try {
      const result = (await reconcile.submit({ date: toApiDate(date), bankBalance: bank })) as { difference: number };
      if (result?.difference === 0) toast.success('موجودی با بانک یکی است');
      else toast.warning(`مغایرت ${formatMoney(Math.abs(result?.difference ?? 0), { withUnit: false })} تومان ثبت شد`);
      setBank(null);
      onDone();
      onClose();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  return (
    <Modal isOpen={!!account} onClose={onClose} className="bg-white lg:min-w-[440px]">
      <div className="flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h3 className="text-lg font-bold text-slate-800">موجودی بانک · {account?.name}</h3>
          <Button variant="outline" className="!px-2" onClick={onClose} aria-label="بستن">
            <IconX className="size-5" />
          </Button>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block font-medium text-slate-700">تاریخ (پایان روز)</label>
            <DatePickerField label="تاریخ" hideLabel value={date} onSelect={setDate} className="w-full justify-center gap-2" />
          </div>
          <div>
            <label className="mb-2 block font-medium text-slate-700">موجودی بانک (تومان)</label>
            <CurrencyInput unit="toman" value={bank} onValueChange={setBank} dir="ltr" className="text-left" />
          </div>
        </div>
        <div className="flex gap-3 border-t border-slate-100 p-5">
          <Button className="flex-1" disabled={bank === null || reconcile.isLoading} onClick={submit}>
            ثبت
          </Button>
          <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
            لغو
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default function CashbookAccountsPage() {
  const meta = useCashMeta();
  const balances = useCashBalances();
  const reorder = useReorderCashAccounts();
  const [arranging, setArranging] = useState(false);
  const [checking, setChecking] = useState<CashAccount | null>(null);
  const [editing, setEditing] = useState<CashAccount | 'new' | null>(null);
  const [text, setText] = useState('');
  const [type, setType] = useState<CashAccountType | null>(null);
  const [official, setOfficial] = useState<boolean | null>(null);
  const [showAll, setShowAll] = useState(false);

  const [confirming, setConfirming] = useState<number | null>(null);
  const yesterday = toApiDate(new Date(Date.now() - 24 * 3600 * 1000));

  // The bank shows what the books say for yesterday: one click records it.
  const confirm = async (account: CashAccount) => {
    setConfirming(account.id);
    try {
      await confirmCashBalance(account.id, yesterday);
      toast.success('موجودی تأیید شد');
      balances.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    } finally {
      setConfirming(null);
    }
  };

  const canSeeUnofficial = !!meta.data?.canSeeUnofficial;
  const balanceOf = useMemo(
    () => new Map<number, CashBalance>((balances.data?.items ?? []).map((b) => [b.id, b])),
    [balances.data],
  );

  const rows = useMemo(() => {
    const term = text.trim();
    return (meta.data?.accounts ?? [])
      .filter((a) => showAll || a.active)
      .filter((a) => !type || a.type === type)
      .filter((a) => official === null || a.official === official)
      .filter(
        (a) =>
          !term ||
          a.name.includes(term) ||
          (a.bankName ?? '').includes(term) ||
          (a.accountNumber ?? '').includes(term) ||
          (a.tasminoCode ?? '') === term,
      )
      .sort((a, b) => Number(b.active) - Number(a.active));
  }, [meta.data, text, type, official, showAll]);

  // Moves an account within what is on screen, then saves the whole order.
  const move = async (id: number, to: 'top' | 'up' | 'down') => {
    const ids = (meta.data?.accounts ?? []).map((a) => a.id);
    const shown = rows.map((a) => a.id);
    const at = shown.indexOf(id);
    const neighbour = to === 'up' ? shown[at - 1] : to === 'down' ? shown[at + 1] : shown[0];
    if (neighbour === undefined || neighbour === id) return;
    ids.splice(ids.indexOf(id), 1);
    ids.splice(to === 'down' ? ids.indexOf(neighbour) + 1 : ids.indexOf(neighbour), 0, id);
    try {
      await reorder.submit({ ids });
      meta.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ذخیره ترتیب انجام نشد');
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
              <Button className="gap-2" onClick={() => setEditing('new')}>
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
              <Button variant={arranging ? 'primary' : 'outline'} size="sm" className="ms-auto" onClick={() => setArranging((v) => !v)}>
                ترتیب
              </Button>
              <Button variant={showAll ? 'primary' : 'outline'} size="sm" onClick={() => setShowAll((v) => !v)}>
                نمایش همه
              </Button>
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
                          {!a.active && <span className="ms-2 text-xs font-normal text-slate-400">غیرفعال</span>}
                          {(a.bankName || a.accountNumber) && (
                            <div className="mt-0.5 text-xs font-normal text-slate-400">
                              {[a.bankName, a.accountNumber].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      ),
                    },
                    {
                      key: 'balance',
                      header: 'موجودی لحظه‌ای',
                      render: (a) => {
                        const b = balanceOf.get(a.id);
                        return b ? (
                          <span dir="ltr" className="font-semibold tabular-nums text-slate-800">
                            {formatMoney(b.balance, { withUnit: false })}
                          </span>
                        ) : (
                          '—'
                        );
                      },
                    },
                    {
                      key: 'check',
                      header: 'مغایرت‌گیری',
                      render: (a) => {
                        const last = balanceOf.get(a.id)?.last;
                        if (!last) return <span className="text-xs text-slate-400">ثبت نشده</span>;
                        return (
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-slate-500">{jalaliDate(last.date)}</span>
                            <DifferenceBadge difference={last.difference} />
                          </div>
                        );
                      },
                    },
                    {
                      key: 'actions',
                      header: '',
                      render: (a) => (
                        <div className="flex w-full items-center justify-end gap-2">
                          {arranging && (
                            <>
                              <Button variant="outline" size="sm" className="!px-2" onClick={() => move(a.id, 'top')} aria-label="اول لیست" title="اول لیست">
                                <IconArrowBarToUp className="size-4" />
                              </Button>
                              <Button variant="outline" size="sm" className="!px-2" onClick={() => move(a.id, 'up')} aria-label="بالاتر" title="بالاتر">
                                <IconChevronUp className="size-4" />
                              </Button>
                              <Button variant="outline" size="sm" className="!px-2" onClick={() => move(a.id, 'down')} aria-label="پایین‌تر" title="پایین‌تر">
                                <IconChevronDown className="size-4" />
                              </Button>
                            </>
                          )}
                          {a.active && (
                            <AccountActions accountId={a.id} onSaved={balances.refresh} />
                          )}
                          {a.active && (
                            <div className="inline-flex divide-x divide-x-reverse divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white text-sm">
                              <button
                                type="button"
                                className="px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
                                onClick={() => setChecking(a)}
                              >
                                موجودی
                              </button>
                              {(balanceOf.get(a.id)?.last?.date ?? '') < yesterday && (
                                <button
                                  type="button"
                                  className="px-2 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                                  aria-label="تأیید موجودی دیروز"
                                  title="بانک دیروز همین را نشان می‌دهد"
                                  disabled={confirming !== null}
                                  onClick={() => confirm(a)}
                                >
                                  <IconCheck className="size-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </DataView>
            </div>
          </Panel>
        </div>

        <BankBalanceModal account={checking} onClose={() => setChecking(null)} onDone={balances.refresh} />

        <AccountFormModal
          account={editing}
          canSeeUnofficial={canSeeUnofficial}
          onClose={() => setEditing(null)}
          onSaved={meta.refresh}
        />
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
