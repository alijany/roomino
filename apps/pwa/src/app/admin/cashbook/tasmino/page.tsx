'use client';

import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button } from '@/ui/atoms';
import { Table } from '@/ui/molecules';
import { IconFileImport, IconFileSpreadsheet, IconX } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useImportTasmino } from '../cashbook.api';
import { TasminoBatch, TasminoImportResult } from '../cashbook.types';
import { jalaliDate } from '../cashbook.util';

const fa = (n: number) => n.toLocaleString('fa-IR');

export default function CashbookTasminoImportPage() {
  const run = useImportTasmino();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<TasminoImportResult | null>(null);

  const pick = (next: File | null) => {
    setFile(next);
    setPreview(null);
  };

  const check = async () => {
    if (!file) return;
    try {
      setPreview((await run.submit({ file, dryRun: true })) as TasminoImportResult);
    } catch (error) {
      toast.error((error as Error)?.message ?? 'فایل بررسی نشد');
    }
  };

  const save = async () => {
    if (!file) return;
    try {
      const result = (await run.submit({ file, dryRun: false })) as TasminoImportResult;
      toast.success(`${fa(result.imported)} پرداخت در دفتر ثبت شد`);
      pick(null);
      if (input.current) input.current.value = '';
    } catch (error) {
      toast.error((error as Error)?.message ?? 'ثبت انجام نشد');
    }
  };

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookTasmino.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconFileImport className="size-6" />}
            title="ورود از تسمینو"
            subtitle="فایل اکسل پرداخت‌های پنل را بدهید تا در دفتر ثبت شود"
          />

          <Panel className="grow gap-4 overflow-auto">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={input}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => pick(e.target.files?.[0] ?? null)}
              />
              <Button variant="outline" className="gap-2" onClick={() => input.current?.click()}>
                <IconFileSpreadsheet className="size-4" />
                انتخاب فایل اکسل
              </Button>
              {file && (
                <span className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <span className="max-w-64 truncate" dir="ltr">
                    {file.name}
                  </span>
                  <button type="button" aria-label="برداشتن فایل" onClick={() => pick(null)}>
                    <IconX className="size-4 text-slate-400" />
                  </button>
                </span>
              )}
              <Button disabled={!file || run.isLoading} onClick={check}>
                {run.isLoading && !preview ? 'در حال بررسی...' : 'بررسی فایل'}
              </Button>
            </div>

            {!preview && (
              <p className="text-sm text-slate-400">
                پرداخت‌هایی که با یک دستور بانکی انجام شده‌اند در دفتر یک ردیف می‌شوند و ریزشان نگه داشته می‌شود. فایلی که قبلاً وارد شده دوباره ثبت نمی‌شود.
              </p>
            )}

            {preview && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  <div className="ui-surface p-3">
                    <div className="text-xs text-slate-500">ردیف‌های فایل</div>
                    <div className="mt-1 text-lg font-bold text-slate-800">{fa(preview.rows)}</div>
                  </div>
                  <div className="ui-surface p-3">
                    <div className="text-xs text-slate-500">جدید</div>
                    <div className="mt-1 text-lg font-bold text-emerald-600">{fa(preview.imported)}</div>
                  </div>
                  <div className="ui-surface p-3">
                    <div className="text-xs text-slate-500">قبلاً وارد شده</div>
                    <div className="mt-1 text-lg font-bold text-slate-800">{fa(preview.skipped)}</div>
                  </div>
                  <div className="ui-surface p-3">
                    <div className="text-xs text-slate-500">جمع مبلغ جدید</div>
                    <div className="mt-1 truncate text-lg font-bold text-slate-800">{formatMoney(preview.totalRial)}</div>
                  </div>
                </div>

                {preview.problems.length > 0 && (
                  <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
                    <div className="mb-2 font-semibold">این ردیف‌ها وارد نمی‌شوند</div>
                    <ul className="space-y-1">
                      {preview.problems.slice(0, 20).map((p, i) => (
                        <li key={i}>
                          ردیف {fa(p.row)}: {p.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.batches.length > 0 ? (
                  <Table<TasminoBatch>
                    rows={preview.batches}
                    rowKey={(b) => `${b.account}-${b.reference}-${b.kind}-${b.official}`}
                    columns={[
                      { key: 'date', header: 'تاریخ', render: (b) => <span className="tabular-nums">{jalaliDate(b.date)}</span> },
                      { key: 'total', header: 'مبلغ (تومان)', render: (b) => <span className="font-semibold tabular-nums">{formatMoney(b.totalRial, { withUnit: false })}</span> },
                      { key: 'account', header: 'حساب', render: (b) => b.account },
                      { key: 'kind', header: 'نوع', render: (b) => (b.kind === 'withdraw' ? 'تسویه ناشرین' : 'هزینه متفرقه') },
                      { key: 'count', header: 'تعداد پرداخت', render: (b) => fa(b.count) },
                      { key: 'ref', header: 'شمارهٔ مرجع', render: (b) => <span dir="ltr" className="font-mono text-xs">{b.reference}</span> },
                      {
                        key: 'status',
                        header: 'وضعیت',
                        render: (b) => (
                          <span className="flex items-center gap-2">
                            <Badge tone={b.status === 'new' ? 'success' : 'warning'}>
                              {b.status === 'new' ? 'جدید' : 'افزوده به ردیف قبلی'}
                            </Badge>
                            {!b.official && <Badge tone="warning">غیررسمی</Badge>}
                          </span>
                        ),
                      },
                    ]}
                  />
                ) : (
                  <p className="text-sm text-slate-500">چیز تازه‌ای برای ثبت نیست.</p>
                )}

                {preview.imported > 0 && (
                  <div className="flex gap-3">
                    <Button disabled={run.isLoading} onClick={save}>
                      ثبت در دفتر
                    </Button>
                    <Button variant="ghost" className="bg-slate-100" onClick={() => pick(null)}>
                      لغو
                    </Button>
                  </div>
                )}
              </>
            )}
          </Panel>
        </div>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
