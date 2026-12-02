'use client';

import { cn } from '@/libs/style/style.util.helpers';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { IconCheck, IconChevronDown, IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import { ReactNode, useMemo, useState } from 'react';

export interface PickerOption {
  id: number;
  label: string;
  /** Small text before the label (a code, say). */
  hint?: string;
  /** Heading the option is listed under. */
  group?: string;
  /** Extra words the search also looks at. */
  keywords?: string;
}

const norm = (text: string) =>
  text
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** A filter that takes several choices, with search and optional headings. */
export function MultiPicker({
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder = 'جستجو',
  groupIcon,
  single = false,
  tall = false,
  onCreate,
  clearable = false,
}: {
  options: PickerOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  /** Shown while nothing is chosen, e.g. «همه حساب‌ها». */
  placeholder: string;
  searchPlaceholder?: string;
  groupIcon?: (group: string) => ReactNode;
  /** Pick exactly one: a click chooses it and closes the list. */
  single?: boolean;
  /** Same height as a form field. */
  tall?: boolean;
  /** Offers «add “text”» when nothing in the list matches what was typed. */
  onCreate?: (text: string) => void;
  /** In single mode, lets the choice be taken back. */
  clearable?: boolean;
}) {
  const [query, setQuery] = useState('');
  const term = norm(query);

  const groups = useMemo(() => {
    const map = new Map<string, PickerOption[]>();
    options
      .filter((o) => !term || norm(`${o.hint ?? ''} ${o.label} ${o.group ?? ''} ${o.keywords ?? ''}`).includes(term))
      .forEach((o) => map.set(o.group ?? '', [...(map.get(o.group ?? '') ?? []), o]));
    return [...map.entries()];
  }, [options, term]);

  const chosen = options.filter((o) => value.includes(o.id));
  const summary =
    chosen.length === 0
      ? placeholder
      : chosen.length === 1
        ? chosen[0].label
        : `${chosen[0].label} و ${(chosen.length - 1).toLocaleString('fa-IR')} مورد دیگر`;

  const toggle = (id: number, close: () => void) => {
    if (single) {
      onChange([id]);
      setQuery('');
      close();
      return;
    }
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };

  return (
    <Popover className="relative">
      <PopoverButton
        className={cn(
          tall ? 'min-h-11 lg:min-h-10' : 'min-h-9',
          'flex w-full items-center gap-2 rounded-xl border bg-white px-3 text-sm shadow-card transition focus:outline-none focus:ring-4 focus:ring-brand-100',
          chosen.length ? 'border-brand-300 text-slate-800' : 'border-slate-200 text-slate-500',
        )}
      >
        <span className="min-w-0 flex-1 truncate text-start">{summary}</span>
        {chosen.length > 1 && (
          <span className="rounded-full bg-brand-50 px-1.5 text-xs font-semibold text-brand-700">
            {chosen.length.toLocaleString('fa-IR')}
          </span>
        )}
        <IconChevronDown className="size-4 shrink-0 text-slate-400" />
      </PopoverButton>

      <PopoverPanel
        anchor="bottom"
        className="z-[70] flex max-h-80 w-[max(var(--button-width),17rem)] flex-col rounded-xl border border-slate-200/80 bg-white shadow-pop [--anchor-gap:6px]"
      >
        {({ close }) => (
        <>
        <div className="relative shrink-0 border-b border-slate-100 p-2">
          <IconSearch className="pointer-events-none absolute start-5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              e.preventDefault();
              const typed = query.trim();
              if (!typed) return;
              // The name already in the list wins; otherwise Enter adds what was typed.
              const exact = options.find((o) => norm(o.label) === term);
              if (exact) {
                toggle(exact.id, close);
              } else if (onCreate) {
                onCreate(typed);
                setQuery('');
                close();
              } else if (single && groups[0]?.[1][0]) {
                toggle(groups[0][1][0].id, close);
              }
            }}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-lg bg-slate-50 ps-9 pe-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {(!single || clearable) && chosen.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="flex shrink-0 items-center gap-1.5 border-b border-slate-100 px-4 py-2 text-xs text-slate-500 hover:bg-slate-50"
          >
            <IconX className="size-3.5" />
            {single ? 'برداشتن انتخاب' : 'برداشتن همهٔ انتخاب‌ها'}
          </button>
        )}

        <div className="min-h-0 overflow-y-auto p-1">
          {groups.map(([group, items]) => (
            <div key={group} className="pt-1">
              {group && (
                <div className="flex items-center gap-1.5 px-3 pb-1 pt-1.5 text-xs font-semibold text-slate-400">
                  {groupIcon?.(group)}
                  <span className="truncate">{group}</span>
                </div>
              )}
              {items.map((o) => {
                const on = value.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    title={o.label}
                    onClick={() => toggle(o.id, close)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-slate-100',
                      group && 'ps-7',
                      on ? 'font-semibold text-brand-700' : 'text-slate-700',
                    )}
                  >
                    {!single && (
                    <span
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded border',
                        on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300',
                      )}
                    >
                      {on && <IconCheck className="size-3" stroke={3} />}
                    </span>
                    )}
                    {o.hint && <span className="w-8 shrink-0 text-xs tabular-nums text-slate-400">{o.hint}</span>}
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {single && on && <IconCheck className="size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
          {onCreate && query.trim() && !options.some((o) => norm(o.label) === term) && (
            <button
              type="button"
              onClick={() => {
                onCreate(query.trim());
                setQuery('');
                close();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm font-medium text-brand-700 hover:bg-brand-50"
            >
              <IconPlus className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">افزودن «{query.trim()}»</span>
            </button>
          )}
          {!groups.length && !(onCreate && query.trim()) && <div className="px-3 py-2 text-sm text-slate-400">موردی پیدا نشد</div>}
        </div>
        </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
