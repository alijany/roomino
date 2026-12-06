'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { Badge, Button, Dropdown, Input, ToggleSwitch } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { IconPlus, IconSettings } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCashMeta,
  useSaveCashCategory,
  useSaveCashTag,
} from '../cashbook.api';
import { RecurringAccessSettings } from '../cashbook.component.recurring-access';
import { CashTelegramSettings } from '../cashbook.component.telegram';
import { FLOW_CLASS_LABELS } from '../cashbook.constants';
import { CashFlowClass } from '../cashbook.types';

type Tab = 'categories' | 'tags' | 'general';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'categories', label: 'سرفصل‌ها' },
  { id: 'tags', label: 'برچسب‌ها' },
  { id: 'general', label: 'تنظیمات' },
];

export default function CashbookSettingsPage() {
  const meta = useCashMeta();
  const [tab, setTab] = useState<Tab>('categories');
  const saveCategory = useSaveCashCategory();
  const saveTag = useSaveCashTag();

  // add-forms
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [groupName, setGroupName] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('out');
  const [flowClass, setFlowClass] = useState<CashFlowClass>('operating');
  const [filter, setFilter] = useState('');

  const run = async (action: () => Promise<unknown>, done: () => void) => {
    try {
      await action();
      meta.refresh();
      done();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'انجام نشد');
    }
  };

  const match = (value: string) => !filter.trim() || value.includes(filter.trim());

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookSettings.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconSettings className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>تنظیمات حسابداری نقدی</h1>
              <p>سرفصل‌ها، برچسب‌ها، اعلان گروه مالی و دسترسی‌ها.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setFilter('');
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  tab === t.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
            {(tab === 'categories' || tab === 'tags') && (
              <Input
                containerClassName="ms-auto w-56"
                placeholder="جستجو"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
          </div>

          <div className="flex grow flex-col overflow-hidden ui-surface p-2">
            <div className="min-h-[26rem] overflow-auto p-2 lg:p-3">
              <DataView data={meta.data} error={meta.error} isLoading={meta.isLoading} onRetry={meta.refresh}>
                {tab === 'general' && (
                  <div className="space-y-4">
                    <CashTelegramSettings />
                    <RecurringAccessSettings />
                  </div>
                )}

                {tab === 'categories' && (
                  <div className="space-y-3">
                    <div className="grid gap-2 rounded-xl border border-dashed border-slate-300 p-3 sm:grid-cols-6">
                      <Input placeholder="کد" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} />
                      <Input containerClassName="sm:col-span-2" placeholder="نام سرفصل" value={name} onChange={(e) => setName(e.target.value)} />
                      <Input placeholder="گروه" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
                      <Dropdown
                        variant="outline"
                        items={[
                          { label: 'پرداخت', value: 'out' as const },
                          { label: 'دریافت', value: 'in' as const },
                        ]}
                        value={direction}
                        onChange={(v) => { if (v) setDirection(v); }}
                      />
                      <div className="flex gap-2">
                        <Dropdown
                          variant="outline"
                          className="grow"
                          items={(Object.keys(FLOW_CLASS_LABELS) as CashFlowClass[]).map((v) => ({ label: FLOW_CLASS_LABELS[v], value: v }))}
                          value={flowClass}
                          onChange={(v) => { if (v) setFlowClass(v); }}
                        />
                        <Button
                          className="!px-3"
                          aria-label="افزودن"
                          disabled={!code.trim() || !name.trim() || !groupName.trim()}
                          onClick={() =>
                            run(
                              () => saveCategory.submit({ code: code.trim(), name: name.trim(), groupName: groupName.trim(), direction, flowClass }),
                              () => {
                                setCode('');
                                setName('');
                              },
                            )
                          }
                        >
                          <IconPlus className="size-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {meta.data?.categories
                        .filter((c) => match(c.name) || match(c.code))
                        .map((c) => (
                          <div key={c.id} className="flex items-center gap-3 py-2">
                            <span className="w-12 text-xs tabular-nums text-slate-400">{c.code}</span>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-slate-800">{c.name}</div>
                              <div className="text-xs text-slate-400">
                                {c.groupName} · {FLOW_CLASS_LABELS[c.flowClass]}
                              </div>
                            </div>
                            <Badge tone={c.direction === 'in' ? 'success' : 'neutral'}>{c.direction === 'in' ? 'دریافت' : 'پرداخت'}</Badge>
                            <ToggleSwitch
                              size="sm"
                              checked={c.active}
                              aria-label="فعال"
                              onChange={(active) => run(() => saveCategory.submit({ id: c.id, active }), () => undefined)}
                            />
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {tab === 'tags' && (
                  <div className="space-y-3">
                    <div className="flex gap-2 rounded-xl border border-dashed border-slate-300 p-3">
                      <Input containerClassName="grow" placeholder="نام برچسب" value={name} onChange={(e) => setName(e.target.value)} />
                      <Button disabled={!name.trim()} onClick={() => run(() => saveTag.submit({ name: name.trim() }), () => setName(''))}>
                        افزودن
                      </Button>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {meta.data?.tags
                        .filter((t) => match(t.name))
                        .map((t) => (
                          <div key={t.id} className="flex items-center gap-3 py-2">
                            <div className="min-w-0 flex-1 font-medium text-slate-800">{t.name}</div>
                            <ToggleSwitch
                              size="sm"
                              checked={t.active}
                              aria-label="فعال"
                              onChange={(active) => run(() => saveTag.submit({ id: t.id, active }), () => undefined)}
                            />
                          </div>
                        ))}
                      {!meta.data?.tags.length && (
                        <p className="py-6 text-center text-sm text-slate-400">برچسبی ثبت نشده است.</p>
                      )}
                    </div>
                  </div>
                )}
              </DataView>
            </div>
          </div>
        </div>
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
