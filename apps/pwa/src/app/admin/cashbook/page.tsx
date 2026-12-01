'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Button } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { IconArrowDownLeft, IconArrowUpRight, IconBook2, IconPlus } from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';
import { useCashBalances, useCashMonthlyReport, useCashTransactions } from './cashbook.api';
import { ACCOUNT_TYPE_LABELS, MONTH_NAMES } from './cashbook.constants';
import { TransactionForm } from './cashbook.component.transaction-form';
import { TransactionRow } from './cashbook.component.transaction-row';
import { currentJalaliMonth, currentJalaliYear } from './cashbook.util';

/** Where money stands now and how this month is going. */
export default function CashbookHomePage() {
  const year = currentJalaliYear();
  const month = currentJalaliMonth();
  const balances = useCashBalances();
  const report = useCashMonthlyReport({ year });
  const recent = useCashTransactions({ limit: 8 });
  const [formOpen, setFormOpen] = useState(false);

  const total = balances.data?.items.filter((a) => a.active).reduce((sum, a) => sum + a.balance, 0) ?? 0;
  const monthIn = report.data?.inTotal[month - 1] ?? 0;
  const monthOut = report.data?.outTotal[month - 1] ?? 0;

  const refreshAll = () => {
    balances.refresh();
    report.refresh();
    recent.refresh();
  };

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookHome.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-auto">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconBook2 className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>حسابداری نقدی</h1>
              <p>موجودی حساب‌ها و خلاصهٔ {MONTH_NAMES[month - 1]} ماه.</p>
            </div>
            <Button className="gap-2" onClick={() => setFormOpen(true)}>
              <IconPlus className="size-4" />
              ثبت تراکنش
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="ui-surface p-4">
              <div className="text-sm text-slate-500">موجودی کل</div>
              <div className="mt-1 text-xl font-bold text-slate-800">{formatMoney(total)}</div>
            </div>
            <div className="ui-surface p-4">
              <div className="flex items-center gap-1 text-sm text-slate-500">
                <IconArrowDownLeft className="size-4 text-emerald-500" />
                دریافتی این ماه
              </div>
              <div className="mt-1 text-xl font-bold text-emerald-600">{formatMoney(monthIn)}</div>
            </div>
            <div className="ui-surface p-4">
              <div className="flex items-center gap-1 text-sm text-slate-500">
                <IconArrowUpRight className="size-4 text-rose-500" />
                پرداختی این ماه
              </div>
              <div className="mt-1 text-xl font-bold text-rose-600">{formatMoney(monthOut)}</div>
            </div>
          </div>

          <div className="ui-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-700">حساب‌ها</h2>
              <Link href="/admin/cashbook/accounts" className="text-sm text-brand-600">
                مدیریت
              </Link>
            </div>
            <DataView
              data={balances.data}
              error={balances.error}
              isLoading={balances.isLoading}
              isEmpty={(d) => !d?.items.length}
              emptyMessage="هنوز حسابی تعریف نشده است."
              onRetry={balances.refresh}
            >
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {balances.data?.items
                  .filter((a) => a.active)
                  .map((account) => (
                    <div key={account.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="font-medium text-slate-800">{account.name}</div>
                      <div className="text-xs text-slate-400">{ACCOUNT_TYPE_LABELS[account.type]}</div>
                      <div
                        className={`mt-2 font-semibold ${account.balance < 0 ? 'text-rose-600' : 'text-slate-700'}`}
                      >
                        {formatMoney(account.balance)}
                      </div>
                    </div>
                  ))}
              </div>
            </DataView>
          </div>

          <div className="ui-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-700">آخرین تراکنش‌ها</h2>
              <Link href="/admin/cashbook/transactions" className="text-sm text-brand-600">
                همه
              </Link>
            </div>
            <DataView
              data={recent.data}
              error={recent.error}
              isLoading={recent.isLoading}
              isEmpty={(d) => !d?.items.length}
              emptyMessage="هنوز تراکنشی ثبت نشده است."
              onRetry={recent.refresh}
            >
              <div className="divide-y divide-slate-100">
                {recent.data?.items.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </div>
            </DataView>
          </div>
        </div>

        <TransactionForm isOpen={formOpen} onClose={() => setFormOpen(false)} onSaved={refreshAll} />
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
