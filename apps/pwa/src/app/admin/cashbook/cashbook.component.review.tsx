'use client';

import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { CashReview } from './cashbook.types';
import { jalaliDate } from './cashbook.util';

type Status = 'checked' | 'mismatch';

const BUTTONS: { status: Status; label: string; Icon: typeof IconCheck; on: string; off: string }[] = [
  { status: 'checked', label: 'مطابقت دارد', Icon: IconCheck, on: 'bg-emerald-500 text-white', off: 'text-slate-300 hover:bg-emerald-50 hover:text-emerald-600' },
  { status: 'mismatch', label: 'مغایرت دارد', Icon: IconAlertTriangle, on: 'bg-rose-500 text-white', off: 'text-slate-300 hover:bg-rose-50 hover:text-rose-600' },
];

/** Tick or flag one row; pressing the chosen one again takes it off. */
export function ReviewButtons({
  review,
  onChange,
  disabled,
}: {
  review?: CashReview | null;
  onChange: (status: Status | null) => void;
  disabled?: boolean;
}) {
  const note = review ? [review.by, review.at ? jalaliDate(review.at.slice(0, 10)) : null].filter(Boolean).join(' · ') : '';

  return (
    <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {BUTTONS.map(({ status, label, Icon, on, off }) => {
        const active = review?.status === status;
        return (
          <button
            key={status}
            type="button"
            disabled={disabled}
            aria-label={label}
            aria-pressed={active}
            title={active && note ? `${label} · ${note}` : label}
            onClick={() => onChange(active ? null : status)}
            className={`inline-flex size-7 items-center justify-center rounded-full transition disabled:opacity-50 ${active ? on : off}`}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
