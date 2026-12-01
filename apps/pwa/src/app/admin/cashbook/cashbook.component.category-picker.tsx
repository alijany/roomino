'use client';

import { cn } from '@/libs/style/style.util.helpers';
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { IconChevronDown, IconX } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { CategoryIcon } from './cashbook.icons';
import { CashCategory } from './cashbook.types';

/** Same letters and Latin digits on both sides, so «۲۱۴» finds code 214. */
const norm = (text: string) =>
  text
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** A searchable category list, grouped by heading. Long names are cut with «…». */
export function CategoryPicker({
  categories,
  value,
  onChange,
  placeholder = 'جستجو یا انتخاب سرفصل',
  clearLabel,
  compact = false,
}: {
  categories: CashCategory[];
  value: number | null;
  onChange: (id: number | null) => void;
  placeholder?: string;
  /** When set, shows a first option that clears the choice (used by filters). */
  clearLabel?: string;
  compact?: boolean;
}) {
  const [query, setQuery] = useState('');
  const term = norm(query);

  const groups = useMemo(() => {
    const map = new Map<string, CashCategory[]>();
    categories
      .filter((c) => !term || norm(`${c.code} ${c.name} ${c.groupName}`).includes(term))
      .forEach((c) => map.set(c.groupName, [...(map.get(c.groupName) ?? []), c]));
    return [...map.entries()];
  }, [categories, term]);

  const selected = categories.find((c) => c.id === value) ?? null;

  return (
    <Combobox<CashCategory | null>
      value={selected}
      by="id"
      onChange={(c) => onChange(c?.id ?? null)}
      onClose={() => setQuery('')}
    >
      <div className="relative">
        <ComboboxInput
          className={cn(
            'w-full truncate rounded-xl border border-slate-200 bg-white px-3.5 pe-16 text-slate-700 shadow-card focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100',
            compact ? 'min-h-9 text-sm' : 'min-h-11 text-sm lg:min-h-10',
          )}
          placeholder={clearLabel && !selected ? clearLabel : placeholder}
          displayValue={(c: CashCategory | null) => (c ? `${c.code}  ${c.name}` : '')}
          onChange={(e) => setQuery(e.target.value)}
        />
        {selected && (
          <button
            type="button"
            aria-label="برداشتن انتخاب"
            title="برداشتن انتخاب"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange(null);
              setQuery('');
            }}
            className="absolute inset-y-0 end-8 flex items-center px-1 text-slate-400 hover:text-slate-600"
          >
            <IconX className="size-4" />
          </button>
        )}
        <ComboboxButton className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-400">
          <IconChevronDown className="size-4" />
        </ComboboxButton>
      </div>
      <ComboboxOptions
        anchor="bottom"
        className="z-[70] max-h-72 w-[max(var(--input-width),16rem)] overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-1 shadow-pop [--anchor-gap:6px] empty:invisible"
      >
        {clearLabel && (
          <ComboboxOption
            value={null}
            className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-400 data-[focus]:bg-slate-100"
          >
            {clearLabel}
          </ComboboxOption>
        )}
        {groups.map(([group, items]) => (
          <div key={group} className="pt-1">
            <div className="flex items-center gap-1.5 px-3 pb-1 pt-1.5 text-xs font-semibold text-slate-400">
              <CategoryIcon group={group} className="size-3.5" />
              <span className="truncate">{group}</span>
            </div>
            {items.map((c) => (
              <ComboboxOption
                key={c.id}
                value={c}
                title={c.name}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 ps-7 text-sm text-slate-700 data-[focus]:bg-slate-100',
                  'data-[selected]:font-semibold data-[selected]:text-brand-700',
                )}
              >
                <span className="w-8 shrink-0 text-xs tabular-nums text-slate-400">{c.code}</span>
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
              </ComboboxOption>
            ))}
          </div>
        ))}
        {!groups.length && <div className="px-3 py-2 text-sm text-slate-400">سرفصلی پیدا نشد</div>}
      </ComboboxOptions>
    </Combobox>
  );
}
