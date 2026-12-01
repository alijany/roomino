'use client';

import { cn } from '@/libs/style/style.util.helpers';
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import { IRANIAN_BANKS } from './cashbook.banks';

/** A searchable list of Iranian banks. Anything typed that isn't listed can still be used. */
export function BankPicker({
  value,
  onChange,
  label = 'بانک',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const [query, setQuery] = useState('');
  const term = query.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  const matches = IRANIAN_BANKS.filter((bank) => bank.includes(term));
  // Offer free text only when nothing in the list matches what was typed.
  const custom = term && !matches.length ? term : null;

  return (
    <div>
      <label className="mb-2 block font-medium text-slate-700">{label}</label>
      <Combobox value={value} onChange={(v: string | null) => onChange(v ?? '')} onClose={() => setQuery('')}>
        <div className="relative">
          <ComboboxInput
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 pe-10 text-sm text-slate-700 shadow-card focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100 lg:min-h-10"
            placeholder="جستجو یا انتخاب بانک"
            displayValue={(v: string) => v}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ComboboxButton className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-400">
            <IconChevronDown className="size-4" />
          </ComboboxButton>
        </div>
        <ComboboxOptions
          anchor="bottom"
          className="z-[70] max-h-60 w-[var(--input-width)] overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-1 shadow-pop [--anchor-gap:6px] empty:invisible"
        >
          {value && (
            <ComboboxOption value="" className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-400 data-[focus]:bg-slate-100">
              بدون بانک
            </ComboboxOption>
          )}
          {custom && (
            <ComboboxOption value={custom} className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-700 data-[focus]:bg-slate-100">
              استفاده از «{custom}»
            </ComboboxOption>
          )}
          {matches.map((bank) => (
            <ComboboxOption
              key={bank}
              value={bank}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-700 data-[focus]:bg-slate-100',
                'data-[selected]:font-semibold data-[selected]:text-brand-700',
              )}
            >
              {bank}
            </ComboboxOption>
          ))}
          {!matches.length && !custom && <div className="px-3 py-2 text-sm text-slate-400">بانکی پیدا نشد</div>}
        </ComboboxOptions>
      </Combobox>
    </div>
  );
}
