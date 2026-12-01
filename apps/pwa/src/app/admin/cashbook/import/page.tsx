'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Button, Input } from '@/ui/atoms';
import { IconFileImport } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { useCashMeta, useImportCash } from '../cashbook.api';
import { ImportResult, ImportRow } from '../cashbook.types';

/**
 * Columns as in the finance sheet: ردیف, تاریخ, مبلغ, شرح, طرف حساب,
 * نوع تعامل, حساب, ماه مالی, کد. Copy the rows from the sheet and paste.
 */
function parse(text: string, kind: 'in' | 'out'): ImportRow[] {
  return text
    .split('\n')
    .map((line) => line.split('\t').map((c) => c.trim()))
    .filter((cols) => cols.length >= 9 && /\d/.test(cols[1] ?? ''))
    .map((cols) => ({
      kind,
      date: cols[1],
      amount: cols[2],
      description: cols[3],
      counterparty: cols[4],
      official: cols[5],
      account: cols[6],
      month: cols[7],
      code: cols[8],
    }));
}

export default function CashbookImportPage() {
  const run = useImportCash();
  const meta = useCashMeta();
  const [kind, setKind] = useState<'in' | 'out'>('out');
  const [text, setText] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const rows = parse(text, kind);

  const send = async (dryRun: boolean) => {
    try {
      const res = await run.submit({ rows, dryRun });
      setResult(res);
      if (!dryRun) {
        toast.success(`${res.imported.toLocaleString('fa-IR')} تراکنش وارد شد`);
        meta.refresh();
      }
    } catch (error) {
      toast.error((error as Error)?.message ?? 'انجام نشد');
    }
  };

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookImport.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-auto">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconFileImport className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>ورود از شیت</h1>
              <p>ردیف‌های شیت را کپی و اینجا بچسبانید. تکراری‌ها دوباره وارد نمی‌شوند.</p>
            </div>
          </div>

          <div className="ui-surface space-y-3 p-4">
            <div className="flex gap-2">
              {(['out', 'in'] as const).map((value) => (
                <button
                  key={value}
                  onClick={() => {
                    setKind(value);
                    setResult(null);
                  }}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                    kind === value ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {value === 'out' ? 'جریانات خروجی' : 'جریانات ورودی'}
                </button>
              ))}
            </div>

            <Input
              textarea
              rows={10}
              dir="ltr"
              className="font-mono text-xs"
              placeholder="ردیف ‹Tab› تاریخ ‹Tab› مبلغ ‹Tab› شرح ‹Tab› طرف حساب ‹Tab› نوع ‹Tab› حساب ‹Tab› ماه ‹Tab› کد"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setResult(null);
              }}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" disabled={!rows.length || run.isLoading} onClick={() => send(true)}>
                بررسی
              </Button>
              <Button disabled={!rows.length || run.isLoading || !result || result.dryRun === false} onClick={() => send(false)}>
                ورود {result?.dryRun ? `${result.imported.toLocaleString('fa-IR')} تراکنش` : ''}
              </Button>
              <span className="text-sm text-slate-400">{rows.length.toLocaleString('fa-IR')} ردیف خوانده شد</span>
            </div>

            {result && (
              <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm text-slate-700">
                <div>
                  {result.dryRun ? 'نتیجهٔ بررسی' : 'نتیجهٔ ورود'}: {result.imported.toLocaleString('fa-IR')} تراکنش
                  {result.skipped > 0 && `، ${result.skipped.toLocaleString('fa-IR')} تکراری (ردشده)`}
                  {result.problems.length > 0 && `، ${result.problems.length.toLocaleString('fa-IR')} ردیف مشکل‌دار`}
                </div>
                <div>جمع مبلغ: {formatMoney(result.totalRial)}</div>
                {result.newAccounts.length > 0 && (
                  <div>حساب‌های جدید: {result.newAccounts.join('، ')}</div>
                )}
                {result.newCounterparties > 0 && (
                  <div>طرف‌حساب جدید: {result.newCounterparties.toLocaleString('fa-IR')}</div>
                )}
                {result.problems.length > 0 && (
                  <ul className="list-inside list-disc text-rose-600">
                    {result.problems.slice(0, 30).map((p) => (
                      <li key={p.row}>
                        ردیف {p.row.toLocaleString('fa-IR')}: {p.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
