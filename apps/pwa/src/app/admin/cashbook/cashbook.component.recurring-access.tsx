'use client';

import { RECURRING_ACCESS, useRecurringRegistrars, useSetRecurringRegistrars } from './cashbook.api';
import { UserPicker } from '@/components/users/users.component.user-picker';
import { DataView, PersonLabel } from '@/ui/molecules';
import { IconRepeat, IconX } from '@tabler/icons-react';
import { toast } from 'react-toastify';

/** People who register recurring expenses from their own panel, besides Finance. */
export function RecurringAccessSettings() {
  const registrars = useRecurringRegistrars();
  const save = useSetRecurringRegistrars();
  const people = registrars.data?.items ?? [];

  const change = async (userIds: number[]) => {
    try {
      await save.submit({ userIds });
      registrars.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'انجام نشد');
    }
  };

  return (
    <DataView data={registrars.data} error={registrars.error} isLoading={registrars.isLoading} onRetry={registrars.refresh}>
      <div className="max-w-xl space-y-3 rounded-xl border border-slate-200 p-4">
        <div className="flex items-start gap-3">
          <IconRepeat className="size-6 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <div className="font-medium text-slate-800">ثبت هزینه‌های دوره‌ای</div>
            <p className="text-sm leading-7 text-slate-500">
              این افراد در پنل خودشان هزینه‌های دوره‌ای را ثبت و ویرایش می‌کنند. پرداخت با تیم مالی است.
            </p>
          </div>
        </div>

        <UserPicker
          value={null}
          onChange={(user) => user && change([...people.map((p) => p.id), user.id])}
          placeholder="افزودن فرد"
          excludeIds={people.map((p) => p.id)}
          source={`${RECURRING_ACCESS}/users`}
          disabled={save.isLoading}
        />

        {people.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <PersonLabel name={person.name} picture={person.profilePicture} fallback="—" avatarClassName="size-8" />
                </div>
                <button
                  type="button"
                  aria-label="برداشتن دسترسی"
                  disabled={save.isLoading}
                  onClick={() => change(people.filter((p) => p.id !== person.id).map((p) => p.id))}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                >
                  <IconX className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-2 text-sm text-slate-400">هنوز کسی اضافه نشده است.</p>
        )}
      </div>
    </DataView>
  );
}
