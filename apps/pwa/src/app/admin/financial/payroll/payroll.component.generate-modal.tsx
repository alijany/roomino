'use client';

import { FormModal } from '@/app/dashboard/attendance/attendance.component.layout';
import { Button, Input } from '@/ui/atoms';
import { DataView, PersonLabel } from '@/ui/molecules';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { matchesSearch, periodLabel } from '../financial.util';
import { useGeneratePayroll, usePayrollCandidates } from './payroll.api';

/** Choose whose lines to make for the month; everyone is chosen to begin with. */
export function GenerateModal({ period, onClose, onDone }: { period: number; onClose: () => void; onDone: () => void }) {
  const { data, error, isLoading, refresh } = usePayrollCandidates(period);
  const generate = useGeneratePayroll();
  /** People the operator turned off. */
  const [off, setOff] = useState<Set<number>>(new Set());

  const [search, setSearch] = useState('');

  const people = data ?? [];
  // A search only narrows what is shown; who is chosen stays as it is.
  const shown = people.filter((p) => matchesSearch(search, [p.name, p.personnelCode, p.jobTitle]));
  const chosen = people.filter((p) => !off.has(p.id));
  const allChosen = shown.length > 0 && shown.every((p) => !off.has(p.id));

  const toggle = (id: number) =>
    setOff((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setOff((prev) => {
      const next = new Set(prev);
      shown.forEach((p) => (allChosen ? next.add(p.id) : next.delete(p.id)));
      return next;
    });

  const handleGenerate = () =>
    generate
      .submit({ period, userIds: chosen.map((p) => p.id) })
      .then((r) => {
        toast.success(r.created ? `${r.created.toLocaleString('fa-IR')} ردیف ساخته شد` : 'ردیف تازه‌ای لازم نبود');
        onDone();
        onClose();
      })
      .catch((e: Error) => toast.error(e?.message ?? 'ساخت ردیف‌ها انجام نشد'));

  return (
    <FormModal
      isOpen
      onClose={onClose}
      title={`ساخت ردیف‌ها — ${periodLabel(period)}`}
      footer={
        <>
          <Button className="flex-1" disabled={!chosen.length || generate.isLoading} onClick={handleGenerate}>
            {generate.isLoading ? 'در حال ساخت...' : `ساخت ${chosen.length.toLocaleString('fa-IR')} ردیف`}
          </Button>
          <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
            لغو
          </Button>
        </>
      }
    >
      <DataView
        data={data}
        error={error}
        isLoading={isLoading}
        isEmpty={(d) => !d?.length}
        emptyMessage="کسی برای ساخت ردیف نمانده است."
        onRetry={refresh}
      >
        <div className="space-y-2">
          <Input
            icon={<IconSearch className="size-4 text-slate-400" />}
            placeholder="نام، کد پرسنلی یا سمت"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-2 pb-2 text-sm text-slate-600">
            <input type="checkbox" className="size-4" checked={allChosen} onChange={toggleAll} />
            <span className="flex-1">انتخاب همه</span>
            <span className="text-xs text-slate-400">
              {chosen.length.toLocaleString('fa-IR')} از {people.length.toLocaleString('fa-IR')} نفر
            </span>
          </label>
          <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
            {shown.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                  <input type="checkbox" className="size-4 shrink-0" checked={!off.has(p.id)} onChange={() => toggle(p.id)} />
                  <PersonLabel name={p.name} picture={p.profilePicture} detail={p.jobTitle ?? p.personnelCode} />
                </label>
              </li>
            ))}
          </ul>
          {!shown.length && <p className="py-4 text-center text-sm text-slate-400">موردی پیدا نشد.</p>}
        </div>
      </DataView>
    </FormModal>
  );
}
