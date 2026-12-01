'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatMoney } from '@/libs/format/format.util';
import { Dropdown } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { IconReportAnalytics } from '@tabler/icons-react';
import { Fragment, useState } from 'react';
import { useCashMeta, useCashMonthlyReport } from '../cashbook.api';
import { MONTH_NAMES } from '../cashbook.constants';
import { currentJalaliYear } from '../cashbook.util';

const num = (value: number) =>
  value === 0 ? '·' : formatMoney(value, { withUnit: false });

const cell = 'whitespace-nowrap px-3 py-2 text-left tabular-nums';
const sticky = 'sticky right-0 z-10 bg-white px-3 py-2 text-right';

/** The year, month by month: what came in and went out, by section and heading. */
export default function CashbookReportPage() {
  const thisYear = currentJalaliYear();
  const [year, setYear] = useState(thisYear);
  const [tagId, setTagId] = useState<number | null>(null);
  const { data: meta } = useCashMeta();
  const report = useCashMonthlyReport({ year, tagId: tagId ?? undefined });

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookReports.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconReportAnalytics className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>گزارش جریان نقدی</h1>
              <p>مبالغ به تومان، به تفکیک ماه و سرفصل.</p>
            </div>
            <div className="flex items-center gap-2">
              <Dropdown
                variant="outline"
                size="sm"
                items={[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => ({
                  label: y.toLocaleString('fa-IR', { useGrouping: false }),
                  value: y,
                }))}
                value={year}
                onChange={(v) => { if (v) setYear(v); }}
              />
              {!!meta?.tags.length && (
                <Dropdown
                  variant="outline"
                  size="sm"
                  placeholder="برچسب"
                  items={[{ label: 'همه', value: null }, ...meta.tags.map((t) => ({ label: t.name, value: t.id }))]}
                  value={tagId}
                  onChange={setTagId}
                />
              )}
            </div>
          </div>

          <div className="flex grow flex-col overflow-hidden ui-surface p-2">
            <div className="overflow-auto">
              <DataView
                data={report.data}
                error={report.error}
                isLoading={report.isLoading}
                onRetry={report.refresh}
              >
                {report.data && (
                  <table className="w-full border-separate border-spacing-0 text-sm">
                    <thead>
                      <tr className="text-slate-500">
                        <th className={`${sticky} sticky top-0 z-20 min-w-56 border-b border-slate-200`}>سرفصل</th>
                        {MONTH_NAMES.map((name) => (
                          <th key={name} className={`${cell} sticky top-0 border-b border-slate-200 bg-white text-center font-medium`}>
                            {name}
                          </th>
                        ))}
                        <th className={`${cell} sticky top-0 border-b border-slate-200 bg-white text-center font-semibold`}>جمع</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-slate-50 text-slate-600">
                        <td className={`${sticky} !bg-slate-50 font-medium`}>موجودی ابتدای سال</td>
                        <td className={cell} colSpan={13}>{formatMoney(report.data.openingCash)}</td>
                      </tr>
                      {report.data.sections.map((section) => {
                        const empty = !section.inflows.length && !section.outflows.length;
                        if (empty) return null;
                        return (
                          <Fragment key={section.flowClass}>
                            <tr>
                              <td colSpan={14} className="bg-brand-50 px-3 py-2 font-semibold text-brand-700">
                                {section.label}
                              </td>
                            </tr>
                            {[
                              { title: 'ورودی', rows: section.inflows, total: section.inTotal, tone: 'text-emerald-600' },
                              { title: 'خروجی', rows: section.outflows, total: section.outTotal, tone: 'text-rose-600' },
                            ]
                              .filter((part) => part.rows.length)
                              .map((part) => (
                                <Fragment key={part.title}>
                                  {part.rows.map((row) => (
                                    <tr key={row.categoryId} className="hover:bg-slate-50">
                                      <td className={sticky}>
                                        <span className="text-xs text-slate-400">{row.code}</span> {row.name}
                                      </td>
                                      {row.months.map((value, i) => (
                                        <td key={i} className={`${cell} text-slate-600`}>{num(value)}</td>
                                      ))}
                                      <td className={`${cell} font-medium text-slate-800`}>{num(row.total)}</td>
                                    </tr>
                                  ))}
                                  <tr className="font-semibold">
                                    <td className={`${sticky} ${part.tone}`}>جمع {part.title} {section.label}</td>
                                    {part.total.map((value, i) => (
                                      <td key={i} className={`${cell} ${part.tone}`}>{num(value)}</td>
                                    ))}
                                    <td className={`${cell} ${part.tone}`}>{num(part.total.reduce((a, b) => a + b, 0))}</td>
                                  </tr>
                                </Fragment>
                              ))}
                          </Fragment>
                        );
                      })}
                      <tr className="border-t bg-slate-50 font-bold text-slate-800">
                        <td className={`${sticky} !bg-slate-50`}>خالص جریان نقدی</td>
                        {report.data.net.map((value, i) => (
                          <td key={i} className={`${cell} ${value < 0 ? 'text-rose-600' : ''}`}>{num(value)}</td>
                        ))}
                        <td className={cell}>{num(report.data.net.reduce((a, b) => a + b, 0))}</td>
                      </tr>
                      <tr className="bg-slate-50 text-slate-600">
                        <td className={`${sticky} !bg-slate-50`}>موجودی پایان ماه</td>
                        {report.data.closing.map((value, i) => (
                          <td key={i} className={cell}>{num(value)}</td>
                        ))}
                        <td className={cell} />
                      </tr>
                    </tbody>
                  </table>
                )}
              </DataView>
            </div>
          </div>
        </div>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
