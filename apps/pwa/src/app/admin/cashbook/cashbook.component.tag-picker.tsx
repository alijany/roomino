'use client';

import { cn } from '@/libs/style/style.util.helpers';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconDots, IconPencil, IconPlus, IconTrash, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { CashTag } from './cashbook.types';
import { sameName } from './cashbook.util';

/** A tag keeps its colour wherever it shows, picked by its id. */
const COLORS = [
  'bg-sky-100 text-sky-800',
  'bg-amber-100 text-amber-800',
  'bg-emerald-100 text-emerald-800',
  'bg-rose-100 text-rose-800',
  'bg-violet-100 text-violet-800',
  'bg-teal-100 text-teal-800',
  'bg-orange-100 text-orange-800',
  'bg-fuchsia-100 text-fuchsia-800',
];
const color = (id: number) => COLORS[id % COLORS.length];

/**
 * The chosen tags sit in the field, each with its own remove button; the list
 * opens to add one — picking, or typing a new name and Enter — then closes.
 */
export function TagPicker({
  tags,
  value,
  onChange,
  onCreate,
  onRename,
  onRemove,
}: {
  tags: CashTag[];
  value: number[];
  onChange: (ids: number[]) => void;
  onCreate: (name: string) => void;
  /** Both resolve to whether it was done. */
  onRename: (id: number, name: string) => Promise<boolean>;
  onRemove: (id: number) => Promise<boolean>;
}) {
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [removing, setRemoving] = useState<CashTag | null>(null);

  const rename = async () => {
    const name = editing?.name.trim();
    if (!editing || !name) return;
    if (await onRename(editing.id, name)) setEditing(null);
  };
  const chosen = tags.filter((t) => value.includes(t.id));
  const rest = tags.filter((t) => !value.includes(t.id) && t.name.toLowerCase().includes(typed.toLowerCase()));
  const exact = tags.find((t) => sameName(t.name, typed));

  const add = (id: number, close: () => void) => {
    if (!value.includes(id)) onChange([...value, id]);
    setQuery('');
    close();
  };
  const create = (close: () => void) => {
    onCreate(typed);
    setQuery('');
    close();
  };

  return (
    <Popover className="relative">
      <div className="flex min-h-9 flex-wrap items-center gap-1.5">
        {chosen.map((tag) => (
          <span
            key={tag.id}
            className={cn('flex items-center gap-1 rounded-full py-0.5 pe-1 ps-3 text-sm', color(tag.id))}
          >
            {tag.name}
            <button
              type="button"
              aria-label={`حذف برچسب ${tag.name}`}
              onClick={() => onChange(value.filter((id) => id !== tag.id))}
              className="rounded-full p-0.5 opacity-60 transition hover:bg-white/60 hover:opacity-100"
            >
              <IconX className="size-3.5" />
            </button>
          </span>
        ))}
        <PopoverButton className="flex min-w-24 flex-1 items-center gap-1 self-stretch px-1 text-sm text-slate-400 focus:outline-none">
          <IconPlus className="size-4" />
          افزودن برچسب
        </PopoverButton>
      </div>

      <PopoverPanel
        anchor="bottom"
        className="z-[70] flex max-h-72 w-[max(var(--button-width),17rem)] flex-col rounded-xl border border-slate-200/80 bg-white shadow-pop [--anchor-gap:6px]"
      >
        {({ close }) => (
          <>
            <div className="shrink-0 border-b border-slate-100 p-2">
              <input
                autoFocus
                value={query}
                maxLength={60}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  if (!typed) return;
                  if (exact) add(exact.id, close);
                  else create(close);
                }}
                placeholder="نام برچسب را بنویسید"
                className="h-9 w-full rounded-lg bg-slate-50 px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <div className="flex min-h-0 flex-col items-start gap-1.5 overflow-y-auto p-2">
              {rest.map((tag) =>
                editing?.id === tag.id ? (
                  <input
                    key={tag.id}
                    autoFocus
                    value={editing.name}
                    maxLength={60}
                    aria-label="نام برچسب"
                    onChange={(e) => setEditing({ id: tag.id, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setEditing(null);
                      }
                      if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      rename();
                    }}
                    className="h-8 w-full rounded-lg border border-brand-300 px-2 text-sm text-slate-700 focus:outline-none"
                  />
                ) : (
                  <div key={tag.id} className="flex w-full items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => add(tag.id, close)}
                      className={cn(
                        'truncate rounded-full px-3 py-0.5 text-sm transition hover:opacity-75',
                        color(tag.id)
                      )}
                    >
                      {tag.name}
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      {menuFor === tag.id && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing({ id: tag.id, name: tag.name });
                              setMenuFor(null);
                            }}
                            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                          >
                            <IconPencil className="size-3.5" />
                            ویرایش
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRemoving(tag);
                              setMenuFor(null);
                              close();
                            }}
                            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                          >
                            <IconTrash className="size-3.5" />
                            حذف
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`گزینه‌های برچسب ${tag.name}`}
                        aria-expanded={menuFor === tag.id}
                        onClick={() => setMenuFor(menuFor === tag.id ? null : tag.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      >
                        <IconDots className="size-4" />
                      </button>
                    </div>
                  </div>
                )
              )}
              {typed && !exact && (
                <button
                  type="button"
                  onClick={() => create(close)}
                  className="flex items-center gap-1.5 px-1 py-1 text-sm font-medium text-brand-700"
                >
                  <IconPlus className="size-4" />
                  افزودن «{typed}»
                </button>
              )}
              {!typed && !rest.length && <span className="px-1 text-sm text-slate-400">برچسب دیگری نیست</span>}
            </div>
          </>
        )}
      </PopoverPanel>
      <ConfirmModal
        isOpen={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing && (await onRemove(removing.id))) setRemoving(null);
        }}
        title="حذف برچسب"
        message={removing ? `«${removing.name}» از همهٔ تراکنش‌ها برداشته و حذف شود؟` : ''}
        confirmButtonText="حذف"
        className="lg:!min-w-[420px]"
      />
    </Popover>
  );
}
