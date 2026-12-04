'use client';

import { RoleProtectedRoute } from '@/components/auth/auth.component.role-protected-route';
import { RouteItems } from '@/components/dashboard/dashboard.constants.route-groups';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { UserPicker, PickableUser } from '@/components/users/users.component.user-picker';
import { Button, Dropdown, Input } from '@/ui/atoms';
import { DataView, DatePickerField, Pagination } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { addMonths, endOfMonth, format as formatDate, startOfMonth } from 'date-fns-jalali';
import { endOfDay, startOfDay } from 'date-fns';
import { IconCashBanknote, IconChevronLeft, IconChevronRight, IconPlus, IconSearch } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  usePaymentRequest,
  usePaymentRequests,
  useRemoveRequest,
} from '@/app/admin/finance/finance.api';
import { RequestForm } from '@/app/admin/finance/finance.component.request-form';
import { PayableTable } from './queue.component.table';
import { PayRequest } from '@/app/admin/finance/finance.component.pay-request';
import { PayableView } from './queue.component.view';
import {
  PaymentRequest,
  PaymentRequestStatus,
  RequestFilterDto,
} from '@/app/admin/finance/finance.types';

type StatusFilter = 'all' | 'payable' | 'paid' | 'removed';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'همه وضعیت‌ها' },
  { value: 'payable', label: 'آماده پرداخت' },
  { value: 'paid', label: 'پرداخت‌شده' },
  { value: 'removed', label: 'حذف‌شده' },
];

type DateMode = 'all' | 'month' | 'range';

/** What has to be paid, and what has been. */
export default function PaymentQueuePage() {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [mode, setMode] = useState<DateMode>('all');
  const [month, setMonth] = useState(() => new Date());
  const [from, setFrom] = useState(() => startOfMonth(new Date()));
  const [to, setTo] = useState(() => endOfMonth(new Date()));
  const [requester, setRequester] = useState<PickableUser | null>(null);
  const [editing, setEditing] = useState<PaymentRequest | null>(null);
  const [removing, setRemoving] = useState<PaymentRequest | null>(null);
  const remove = useRemoveRequest();
  const [text, setText] = useState('');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<PaymentRequest | null>(null);
  const [paying, setPaying] = useState<PaymentRequest | null>(null);

  const filters = useMemo<RequestFilterDto>(() => {
    const first = mode === 'month' ? startOfMonth(month) : from;
    const last = mode === 'month' ? endOfMonth(month) : to;
    const base: RequestFilterDto = {
      page,
      limit: 20,
      text: text || undefined,
      requesterId: requester?.id,
      // «همه» sends no dates at all.
      createdFrom: mode === 'all' ? undefined : startOfDay(first).toISOString(),
      createdTo: mode === 'all' ? undefined : endOfDay(last).toISOString(),
    };

    switch (status) {
      case 'payable':
        return { ...base, status: [PaymentRequestStatus.APPROVED] };
      case 'paid':
        return { ...base, status: [PaymentRequestStatus.PAID] };
      case 'removed':
        return { ...base, status: [PaymentRequestStatus.CANCELLED] };
      default:
        return {
          ...base,
          status: Object.values(PaymentRequestStatus).filter((s) => s !== PaymentRequestStatus.CANCELLED),
        };
    }
  }, [status, mode, month, from, to, requester, text, page]);

  /** Any change of filter goes back to the first page. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(0);
    };

  const { data, error, isLoading, refresh } = usePaymentRequests(filters);

  // «?request=12» opens that one: notifications and the ledger link here.
  const [linked, setLinked] = useState<number>();
  const { data: opened } = usePaymentRequest(linked);
  useEffect(() => {
    setLinked(Number(new URLSearchParams(window.location.search).get('request')) || undefined);
  }, []);
  useEffect(() => {
    if (!opened) return;
    setViewing(opened);
    setLinked(undefined);
  }, [opened]);

  return (
    <RoleProtectedRoute allowedRoles={RouteItems.financeQueue.roles}>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconCashBanknote className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>درخواست‌های پرداختنی</h1>
              <p>{data?.meta ? `${data.meta.total.toLocaleString('fa-IR')} درخواست` : 'درخواست‌های پرداخت شرکت'}</p>
            </div>
            <Button className="gap-2" onClick={() => setFormOpen(true)}>
              <IconPlus className="size-4" />
              درخواست جدید
            </Button>
          </div>

          <div className="flex grow flex-col gap-3 overflow-hidden ui-surface p-2">
            <div className="flex flex-wrap items-center gap-2 px-2 pt-1">
              <div className="min-w-52 flex-1 sm:max-w-xs">
                <Input
                  icon={<IconSearch className="size-4 text-slate-400" />}
                  placeholder="جستجو در عنوان"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setPage(0);
                  }}
                />
              </div>
              <div className="w-44">
                <Dropdown
                  variant="outline"
                  items={STATUS_FILTERS}
                  value={status}
                  onChange={(value) => change(setStatus)(value as StatusFilter)}
                />
              </div>
              <div className="w-56">
                <UserPicker
                  value={requester}
                  onChange={change(setRequester)}
                  placeholder="همه ثبت‌کننده‌ها"
                  source="/finance/requests/requesters"
                />
              </div>
              <div role="group" aria-label="بازه تاریخ" className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    ['all', 'همه'],
                    ['month', 'ماهانه'],
                    ['range', 'بازه دلخواه'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => change(setMode)(value)}
                    className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      mode === value ? 'bg-white text-slate-800 shadow-card' : 'text-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {mode === 'month' && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="!px-2"
                    aria-label="ماه قبل"
                    onClick={() => change(setMonth)(addMonths(month, -1))}
                  >
                    <IconChevronRight className="size-4" />
                  </Button>
                  <span className="min-w-28 text-center text-sm font-semibold text-slate-700">
                    {formatDate(month, 'LLLL yyyy')}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="!px-2"
                    aria-label="ماه بعد"
                    onClick={() => change(setMonth)(addMonths(month, 1))}
                  >
                    <IconChevronLeft className="size-4" />
                  </Button>
                </div>
              )}
              {mode === 'range' && (
                <>
                  <DatePickerField label="از تاریخ" value={from} onSelect={change(setFrom)} />
                  <DatePickerField label="تا تاریخ" value={to} onSelect={change(setTo)} />
                </>
              )}
            </div>

            <div className="overflow-auto p-2 lg:p-3">
              <DataView
                data={data}
                error={error}
                isLoading={isLoading}
                isEmpty={(d) => !d?.items.length}
                emptyMessage="درخواستی یافت نشد"
                onRetry={refresh}
              >
                <PayableTable
                  requests={data?.items ?? []}
                  showStatus={status !== 'payable'}
                  onPay={setPaying}
                  onView={setViewing}
                />

                {data?.meta && data.meta.pageCount > 1 && (
                  <div className="pt-6">
                    <Pagination
                      itemPerPage={10}
                      page={page + 1}
                      totalCount={data.meta.total}
                      onNavigate={(next) => {
                        setPage(next - 1);
                        return '#';
                      }}
                    />
                  </div>
                )}
              </DataView>
            </div>
          </div>
        </div>

        {formOpen && <RequestForm onClose={() => setFormOpen(false)} onSaved={refresh} />}
        {editing && (
          <RequestForm key={editing.id} editing={editing} onClose={() => setEditing(null)} onSaved={refresh} />
        )}
        <ConfirmModal
          isOpen={removing !== null}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (!removing) return;
            try {
              await remove.submit(removing.id);
              toast.success('درخواست حذف شد');
              refresh();
            } catch (error) {
              toast.error((error as Error)?.message ?? 'حذف انجام نشد');
            }
            setRemoving(null);
          }}
          title="حذف درخواست"
          message={`«${removing?.title ?? ''}» حذف شود؟`}
          confirmButtonText="حذف"
          cancelButtonText="بازگشت"
        />
        {viewing && (
          <PayableView
            request={viewing}
            onClose={() => setViewing(null)}
            onEdit={() => {
              setViewing(null);
              setEditing(viewing);
            }}
            onRemove={() => {
              setViewing(null);
              setRemoving(viewing);
            }}
            onPay={() => {
              setViewing(null);
              setPaying(viewing);
            }}
          />
        )}
        {paying && <PayRequest requestId={paying.id} onClose={() => setPaying(null)} onPaid={refresh} />}
      </DashbaordLayout>
    </RoleProtectedRoute>
  );
}
