'use client';

import { PageHeader, Panel } from '@/app/dashboard/attendance/attendance.component.layout';
import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { Badge, Button, Input } from '@/ui/atoms';
import { DataView, Table } from '@/ui/molecules';
import { IconEye, IconPencil, IconPlus, IconSearch, IconUsers } from '@tabler/icons-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useCashMeta } from '../cashbook.api';
import { CounterpartyFormModal } from '../cashbook.component.counterparty-form';
import { CashCounterparty } from '../cashbook.types';

const norm = (text: string) => text.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').trim();

export default function CashbookCounterpartiesPage() {
  const meta = useCashMeta();
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<CashCounterparty | 'new' | null>(null);

  const rows = useMemo(() => {
    const term = norm(text);
    return (meta.data?.counterparties ?? [])
      .filter((c) => showAll || c.active)
      .filter(
        (c) =>
          !term ||
          norm(c.name).includes(term) ||
          (c.phone ?? '').includes(term) ||
          (c.sheba ?? '').includes(term.toUpperCase()) ||
          (c.cardNumber ?? '').includes(term) ||
          (c.nationalId ?? '').includes(term),
      )
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'fa'));
  }, [meta.data, text, showAll]);

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.cashbookCounterparties.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<IconUsers className="size-6" />}
            title="طرف‌حساب‌ها"
            subtitle="کسانی که به آن‌ها پرداخت می‌شود یا از آن‌ها دریافت می‌شود"
            actions={
              <Button className="gap-2" onClick={() => setEditing('new')}>
                <IconPlus className="size-4" />
                افزودن طرف‌حساب
              </Button>
            }
          />

          <Panel className="grow gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-52 flex-1 sm:max-w-sm">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در نام، تلفن، شبا و کارت"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
              <Button variant={showAll ? 'primary' : 'outline'} size="sm" className="ms-auto" onClick={() => setShowAll((v) => !v)}>
                نمایش همه
              </Button>
            </div>

            <div className="overflow-auto">
              <DataView
                data={meta.data}
                error={meta.error}
                isLoading={meta.isLoading}
                isEmpty={() => !rows.length}
                emptyMessage="طرف‌حسابی پیدا نشد."
                onRetry={meta.refresh}
              >
                <Table
                  rows={rows}
                  rowKey={(c) => c.id}
                  columns={[
                    {
                      key: 'name',
                      header: 'نام',
                      render: (c) => (
                        <div>
                          <Link href={`/admin/cashbook/counterparties/${c.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                            {c.name}
                          </Link>
                          {!c.active && <span className="ms-2 text-xs font-normal text-slate-400">غیرفعال</span>}
                        </div>
                      ),
                    },
                    {
                      key: 'nationalId',
                      header: 'کد ملی',
                      render: (c) => (c.nationalId ? <span dir="ltr" className="tabular-nums">{c.nationalId}</span> : '—'),
                    },
                    {
                      key: 'phone',
                      header: 'تلفن',
                      render: (c) => (c.phone ? <span dir="ltr" className="tabular-nums">{c.phone}</span> : '—'),
                    },
                    {
                      key: 'account',
                      header: 'شبا / کارت',
                      render: (c) => {
                        const value = c.sheba || c.cardNumber;
                        return value ? (
                          <span dir="ltr" className="tabular-nums">
                            {value}
                          </span>
                        ) : (
                          '—'
                        );
                      },
                    },
                    {
                      key: 'official',
                      header: 'رسمی | غیررسمی',
                      render: (c) => (
                        <Badge tone={c.official ? 'success' : 'warning'}>{c.official ? 'رسمی' : 'غیررسمی'}</Badge>
                      ),
                    },
                    {
                      key: 'actions',
                      header: '',
                      render: (c) => (
                        <div className="flex w-full items-center justify-end gap-2">
                          <Link href={`/admin/cashbook/counterparties/${c.id}`}>
                            <Button variant="outline" size="sm" className="!px-2" aria-label="مشاهده" title="مشاهده">
                              <IconEye className="size-4" />
                            </Button>
                          </Link>
                          <Button variant="outline" size="sm" className="!px-2" aria-label="ویرایش" title="ویرایش" onClick={() => setEditing(c)}>
                            <IconPencil className="size-4" />
                          </Button>
                        </div>
                      ),
                    },
                  ]}
                />
              </DataView>
            </div>
          </Panel>
        </div>

        <CounterpartyFormModal counterparty={editing} canSeeUnofficial={!!meta.data?.canSeeUnofficial} onClose={() => setEditing(null)} onSaved={meta.refresh} />
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
