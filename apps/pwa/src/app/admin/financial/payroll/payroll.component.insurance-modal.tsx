'use client';

import { FormModal } from '@/app/dashboard/attendance/attendance.component.layout';
import { jalaliLabel } from '@/app/dashboard/attendance/attendance.util';
import { Button, Input } from '@/ui/atoms';
import { Badge } from '@/ui/atoms/ui.badge';
import { DataView, Table } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconBuilding, IconCheck, IconChevronDown, IconDownload, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { CopyAmount } from '../financial.component.copy-amount';
import { downloadFile, matchesSearch, periodLabel, rial } from '../financial.util';
import { useInsuranceMonth, useSetInsurancePayment } from './payroll.api';
import { SettleModal } from './payroll.component.settle-modal';
import { InsuranceMonth, InsuranceRow, InsuranceSummary } from './payroll.types';

type Filter = 'all' | 'unpaid' | 'paid';

const FILTERS: [Filter, string][] = [
  ['all', 'همه'],
  ['unpaid', 'تسویه‌نشده'],
  ['paid', 'تسویه‌شده'],
];

/**
 * The month's social-insurance list: each insured person's two shares, who
 * bears the worker's, what it costs the company, and whether it has been paid —
 * marked one by one or for the chosen rows together, and exported to Excel.
 */
export function InsuranceModal({ period, canEdit, onClose, onChanged }: { period: number; canEdit: boolean; onClose: () => void; onChanged?: () => void }) {
  const { data, error, isLoading, refresh } = useInsuranceMonth(period);
  const setPayment = useSetInsurancePayment();
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  /** The rows waiting for a payment day, or for a confirmation to take it back. */
  const [paying, setPaying] = useState<InsuranceRow[] | null>(null);
  const [unpaying, setUnpaying] = useState<InsuranceRow[] | null>(null);
  const [downloading, setDownloading] = useState(false);

  const [search, setSearch] = useState('');
  const inFilter = (data?.rows ?? []).filter((r) => filter === 'all' || (filter === 'paid') === Boolean(r.paidOn));
  const shown = inFilter.filter((r) => matchesSearch(search, [r.name, r.personnelCode, r.nationalId, r.insuranceNumber]));
  // A search keeps what was ticked, so people can be picked one search after another.
  const chosen = inFilter.filter((r) => selected.has(r.lineId));
  const allChosen = shown.length > 0 && shown.every((r) => selected.has(r.lineId));
  const payable = chosen.filter((r) => r.status === 'final' && !r.paidOn);
  const paidChosen = chosen.filter((r) => r.paidOn);
  const exported = chosen.length ? chosen : shown;

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      shown.forEach((r) => (allChosen ? next.delete(r.lineId) : next.add(r.lineId)));
      return next;
    });

  const sum = (rows: InsuranceRow[], pick: (r: InsuranceRow) => number) => rows.reduce((t, r) => t + pick(r), 0);

  const submit = (rows: InsuranceRow[], paid: boolean, date?: string) =>
    setPayment
      .submit({ period, lineIds: rows.map((r) => r.lineId), paid, date })
      .then((r) => {
        toast.success(`${r.changed.toLocaleString('fa-IR')} مورد ${paid ? 'تسویه‌شده' : 'تسویه‌نشده'} ثبت شد`);
        setPaying(null);
        setSelected(new Set());
        refresh();
        onChanged?.();
      })
      .catch((e: Error) => toast.error(e?.message ?? 'ثبت وضعیت انجام نشد'))
      .finally(() => setUnpaying(null));

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const all = exported.length === (data?.rows.length ?? 0);
      const query = all ? '' : `?lines=${exported.map((r) => r.lineId).join(',')}`;
      await downloadFile(`/admin/finance/payroll/${period}/insurance/xlsx${query}`, `payroll-${period}-insurance.xlsx`);
    } catch (e) {
      toast.error((e as Error)?.message ?? 'دریافت فایل ناموفق بود');
    } finally {
      setDownloading(false);
    }
  };

  const checkbox = (label: string, checked: boolean, onChange: () => void) => (
    <input type="checkbox" className="size-4 shrink-0" aria-label={label} checked={checked} onChange={onChange} />
  );

  return (
    <FormModal
      isOpen
      onClose={onClose}
      xl
      title={`لیست بیمه — ${periodLabel(period)}`}
      footer={
        <>
          <Button className="flex-1 gap-1" disabled={!exported.length || downloading} onClick={handleDownload}>
            <IconDownload className="size-4" />
            {downloading ? 'در حال ساخت فایل...' : `دریافت فایل Excel (${exported.length.toLocaleString('fa-IR')} نفر)`}
          </Button>
          <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
            بستن
          </Button>
        </>
      }
    >
      <DataView
        data={data}
        error={error}
        isLoading={isLoading}
        isEmpty={(d) => !d?.rows.length}
        emptyMessage="در این ماه ردیف بیمه‌داری نیست."
        onRetry={refresh}
      >
        {data && (
          <div className="space-y-4">
            {data.summary && <Summary summary={data.summary} totals={data.totals} />}

            {data.rows.some((r) => r.status === 'draft') && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                مبلغ ردیف‌های پیش‌نویس ممکن است تغییر کند. تسویه بعد از قطعی شدن ثبت می‌شود.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-full sm:w-64">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="نام، کد پرسنلی، کد ملی یا شماره بیمه"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-sm" role="group" aria-label="وضعیت تسویه">
                {FILTERS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-1.5 ${filter === value ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                {checkbox('انتخاب همه', allChosen, toggleAll)}
                انتخاب همه
              </label>
            </div>

            {chosen.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2 text-sm">
                <span className="me-auto text-slate-600">
                  {chosen.length.toLocaleString('fa-IR')} نفر · {rial(sum(chosen, (r) => r.total))} ریال
                </span>
                {canEdit && (
                  <>
                    <Button size="sm" disabled={!payable.length || setPayment.isLoading} onClick={() => setPaying(payable)}>
                      تسویه شد ({payable.length.toLocaleString('fa-IR')})
                    </Button>
                    <Button size="sm" variant="outline" disabled={!paidChosen.length || setPayment.isLoading} onClick={() => setUnpaying(paidChosen)}>
                      لغو تسویه ({paidChosen.length.toLocaleString('fa-IR')})
                    </Button>
                  </>
                )}
              </div>
            )}

            <Table
              rows={shown}
              rowKey={(r) => r.lineId}
              columns={[
                {
                  key: 'name',
                  header: 'نام',
                  render: (r) => (
                    <label className="flex items-center gap-2">
                      {checkbox(`انتخاب ${r.name ?? ''}`, selected.has(r.lineId), () => toggle(r.lineId))}
                      <span className="min-w-0">
                        <span className="block">{r.name ?? '—'}</span>
                        <span className="flex flex-wrap items-center gap-1 text-xs font-normal text-slate-400">
                          {r.insuranceNumber ? <bdi dir="ltr">{r.insuranceNumber}</bdi> : 'بدون شماره بیمه'}
                          {r.status === 'draft' && <Badge tone="warning" size="sm">پیش‌نویس</Badge>}
                        </span>
                      </span>
                    </label>
                  ),
                },
                {
                  key: 'worker',
                  header: <WithUnit>سهم کارگر</WithUnit>,
                  numeric: true,
                  render: (r) => (
                    <span className="inline-flex items-center gap-1">
                      {r.workerCovered && (
                        <span
                          role="img"
                          className="inline-flex text-slate-400"
                          title={r.variableOnWorker ? 'با تسمینو؛ سهم مزایای متغیر از کارمند' : 'با تسمینو'}
                          aria-label="با تسمینو"
                        >
                          <IconBuilding className="size-3.5" />
                        </span>
                      )}
                      <CopyAmount value={r.workerShare} />
                    </span>
                  ),
                },
                { key: 'employer', header: <WithUnit>سهم کارفرما</WithUnit>, numeric: true, render: (r) => <CopyAmount value={r.employerShare} /> },
                { key: 'total', header: <WithUnit>جمع حق بیمه</WithUnit>, numeric: true, render: (r) => <strong><CopyAmount value={r.total} /></strong> },
                { key: 'cost', header: <WithUnit>هزینه‌ی تسمینو</WithUnit>, numeric: true, render: (r) => <CopyAmount value={r.companyCost} /> },
                {
                  key: 'paid',
                  header: 'تسویه',
                  render: (r) =>
                    r.paidOn ? (
                      <button
                        type="button"
                        disabled={!canEdit}
                        title="لغو تسویه"
                        onClick={() => setUnpaying([r])}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs whitespace-nowrap text-emerald-700"
                      >
                        <IconCheck className="size-3" />
                        {jalaliLabel(r.paidOn)}
                      </button>
                    ) : canEdit && r.status === 'final' ? (
                      <Button size="sm" variant="outline" className="!px-2 text-xs whitespace-nowrap" onClick={() => setPaying([r])}>
                        تسویه شد
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400">تسویه‌نشده</span>
                    ),
                },
              ]}
            />
            {!shown.length && <p className="py-4 text-center text-sm text-slate-400">موردی پیدا نشد.</p>}
          </div>
        )}
      </DataView>
      {paying && (
        <SettleModal
          title="تسویه‌ی بیمه"
          message={`${paying.length === 1 ? (paying[0].name ?? '') : `${paying.length.toLocaleString('fa-IR')} نفر`} — ${rial(sum(paying, (r) => r.total))} ریال`}
          initialKind="both"
          busy={setPayment.isLoading}
          onClose={() => setPaying(null)}
          onConfirm={(_kind, date) => submit(paying, true, date)}
        />
      )}
      <ConfirmModal
        isOpen={!!unpaying}
        onClose={() => setUnpaying(null)}
        onConfirm={() => {
          if (unpaying) void submit(unpaying, false);
        }}
        title="لغو تسویه"
        message={`بیمه‌ی ${(unpaying?.length ?? 0).toLocaleString('fa-IR')} نفر لغو تسویه شود؟`}
        confirmButtonText="لغو تسویه"
        isLoading={setPayment.isLoading}
      />
    </FormModal>
  );
}

const percent = (value: number) => `٪${value.toLocaleString('fa-IR')}`;

/** The premium's parts as on the social-insurance list, and its details folded away. */
function Summary({ summary: s, totals }: { summary: InsuranceSummary; totals: InsuranceMonth['totals'] }) {
  const shares: [string, number][] = [
    [`بیمه‌ی بیکاری (${percent(s.unemploymentRate)})`, s.unemployment],
    [`سهم کارفرما (${percent(s.employerRate)})`, s.employerOnly],
    [`سهم بیمه‌شده (${percent(s.workerRate)})`, totals.workerShare],
    [`جمع (${percent(s.workerRate + s.employerRate + s.unemploymentRate)})`, totals.total],
    ['هزینه‌ی کل سازمان', totals.companyCost],
  ];
  const details: [string, string][] = [
    ['تعداد نفرات', totals.count.toLocaleString('fa-IR')],
    ['جمع روزهای کارکرد', s.days.toLocaleString('fa-IR')],
    ['نرخ حق بیمه', (s.employerRate + s.unemploymentRate).toLocaleString('fa-IR')],
    ['جمع دستمزد روزانه', `${rial(s.dailyWage)} ریال`],
    ['جمع دستمزد ماهانه', `${rial(s.monthlyWage)} ریال`],
    ['جمع مزایای ماهانه‌ی مشمول', `${rial(s.insurableBenefits)} ریال`],
    ['جمع دستمزد و مزایای ماهانه‌ی مشمول', `${rial(s.insurableTotal)} ریال`],
    ['جمع دستمزد و مزایای مشمول و غیرمشمول', `${rial(s.grossTotal)} ریال`],
  ];

  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-100 p-3 md:grid-cols-5">
        {shares.map(([label, value], i) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className={`mt-1 tabular-nums text-slate-900 ${i >= shares.length - 2 ? 'font-bold' : 'font-semibold'}`}>
              {rial(value)} <span className="text-[10px] font-normal text-slate-400">ریال</span>
            </dd>
          </div>
        ))}
      </dl>

      <details className="group rounded-xl border border-slate-200">
        <summary className="flex cursor-pointer list-none items-center justify-between p-3 text-sm font-medium text-slate-700 [&::-webkit-details-marker]:hidden">
          ریز اطلاعات لیست
          <IconChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>
        <dl className="grid gap-x-8 gap-y-2 border-t border-slate-100 p-3 text-sm md:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-semibold tabular-nums text-slate-800">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function WithUnit({ children }: { children: string }) {
  return (
    <>
      {children} <span className="text-[10px] font-normal text-slate-400">(ریال)</span>
    </>
  );
}
