'use client';

import {
  MY_RECURRING,
  useDeleteRecurring,
  useMyRecurringAccess,
  useMyRecurringExpenses,
} from '@/app/admin/finance/finance.api';
import { Currency, RecurringExpense } from '@/app/admin/finance/finance.types';
import { describeDueDate, formatJalali } from '@/app/admin/finance/finance.util';
import { RecurringForm } from '@/app/admin/finance/recurring/recurring.component.form';
import ProtectedRoute from '@/components/auth/auth.component.protected-route';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { formatForeign, formatMoney } from '@/libs/format/format.util';
import { Badge, Button, Input } from '@/ui/atoms';
import { DataView, Pagination, Table, TableColumn } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconPlus, IconRepeat, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';

const LIMIT = 20;

/** Recurring expenses a person registers and looks after; paying them is Finance's. */
export default function MyRecurringPage() {
  const access = useMyRecurringAccess();
  const granted = access.data?.granted;
  const [page, setPage] = useState(0);
  const [text, setText] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringExpense | null>(null);
  const [removing, setRemoving] = useState<RecurringExpense | null>(null);
  const remove = useDeleteRecurring(MY_RECURRING);
  const list = useMyRecurringExpenses(granted ? { page, limit: LIMIT, text: text.trim() || undefined } : undefined);

  const columns: TableColumn<RecurringExpense>[] = [
    {
      key: 'title',
      header: 'عنوان',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-slate-800">{row.title}</span>
          {row.description && <span className="block max-w-56 truncate text-xs text-slate-500">{row.description}</span>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'مبلغ هر دوره',
      render: (row) => (
        <span className="whitespace-nowrap font-semibold tabular-nums text-slate-800">
          {row.currency === Currency.IRR
            ? formatMoney(row.amountRial ?? row.amountMinor)
            : formatForeign(row.amountMinor, row.currency)}
        </span>
      ),
    },
    {
      key: 'next',
      header: 'سررسید بعدی',
      render: (row) => (
        <div className="flex flex-col items-start gap-0.5">
          <span className="tabular-nums text-slate-700">{formatJalali(row.nextDueDate)}</span>
          <span className="text-xs text-slate-500">{describeDueDate(row.nextDueDate)}</span>
        </div>
      ),
    },
    {
      key: 'state',
      header: 'وضعیت',
      render: (row) => <Badge tone={row.active ? 'success' : 'muted'}>{row.active ? 'فعال' : 'غیرفعال'}</Badge>,
    },
    {
      key: 'actions',
      header: 'عملیات',
      headerClassName: 'text-left',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={(event) => {
              // The row itself opens the editor: the button must not do it twice.
              event.stopPropagation();
              setEditing(row);
            }}
          >
            ویرایش
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-rose-500"
            onClick={(event) => {
              event.stopPropagation();
              setRemoving(row);
            }}
          >
            حذف
          </Button>
        </div>
      ),
    },
  ];

  return (
    <ProtectedRoute>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconRepeat className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>هزینه‌های دوره‌ای</h1>
              <p>هزینه‌هایی که هر دوره تکرار می‌شوند را ثبت کنید. پرداخت‌شان با تیم مالی است.</p>
            </div>
            {granted && (
              <Button className="gap-2" onClick={() => setFormOpen(true)}>
                <IconPlus className="size-4" />
                هزینه جدید
              </Button>
            )}
          </div>

          <div className="flex grow flex-col gap-2 overflow-auto ui-surface p-2 lg:p-3">
            <DataView
              data={access.data}
              error={access.error}
              isLoading={access.isLoading}
              onRetry={access.refresh}
              isEmpty={(d) => !d?.granted}
              emptyMessage="دسترسی به این بخش برای شما فعال نیست"
            >
              <div className="w-full sm:max-w-xs">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در عنوان و توضیحات"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setPage(0);
                  }}
                />
              </div>
              <DataView
                data={list.data}
                error={list.error}
                isLoading={list.isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage={text.trim() ? 'موردی با این جستجو پیدا نشد' : 'هنوز هزینه‌ای ثبت نکرده‌اید'}
                onRetry={list.refresh}
              >
                <Table columns={columns} rows={list.data?.items ?? []} rowKey={(row) => row.id} onRowClick={setEditing} />

                {list.data?.meta && list.data.meta.pageCount > 1 && (
                  <div className="pt-6">
                    <Pagination
                      itemPerPage={LIMIT}
                      page={page + 1}
                      totalCount={list.data.meta.total}
                      onNavigate={(next) => {
                        setPage(next - 1);
                        return '#';
                      }}
                    />
                  </div>
                )}
              </DataView>
            </DataView>
          </div>
        </div>

        {formOpen && <RecurringForm base={MY_RECURRING} onClose={() => setFormOpen(false)} onSaved={list.refresh} />}
        {editing && (
          <RecurringForm
            key={editing.id}
            base={MY_RECURRING}
            schedule={editing}
            onClose={() => setEditing(null)}
            onSaved={list.refresh}
          />
        )}
        <ConfirmModal
          isOpen={removing !== null}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (!removing) return;
            try {
              await remove.submit(removing.id);
              toast.success('هزینه دوره‌ای حذف یا غیرفعال شد');
              list.refresh();
            } catch (error) {
              toast.error((error as Error)?.message ?? 'حذف انجام نشد');
            }
            setRemoving(null);
          }}
          title="حذف هزینه دوره‌ای"
          message={`«${removing?.title ?? ''}» حذف شود؟ اگر قبلاً درخواستی ساخته باشد، به جای حذف غیرفعال می‌شود.`}
          confirmButtonText="حذف"
          cancelButtonText="بازگشت"
        />
      </DashbaordLayout>
    </ProtectedRoute>
  );
}
