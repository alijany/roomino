'use client';

import {
  MY_REQUESTS,
  usePaymentRequest,
  usePaymentRequests,
  useRemoveRequest,
} from '@/app/admin/finance/finance.api';
import { RequestForm } from '@/app/admin/finance/finance.component.request-form';
import { PaymentRequest, PaymentRequestStatus } from '@/app/admin/finance/finance.types';
import { PayableTable } from '@/app/admin/finance/queue/queue.component.table';
import { PayableView } from '@/app/admin/finance/queue/queue.component.view';
import ProtectedRoute from '@/components/auth/auth.component.protected-route';
import { DashbaordLayout } from '@/components/dashboard/dashboard.layout';
import { Button, Input } from '@/ui/atoms';
import { DataView, Pagination } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconCashBanknote, IconPlus, IconSearch } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';

const LIMIT = 20;

/** One's own payment requests: ask, and see whether it has been paid. */
export default function MyPaymentRequestsPage() {
  const [page, setPage] = useState(0);
  const [text, setText] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<PaymentRequest | null>(null);
  const [editing, setEditing] = useState<PaymentRequest | null>(null);
  const [removing, setRemoving] = useState<PaymentRequest | null>(null);
  const remove = useRemoveRequest(MY_REQUESTS);
  const { data, error, isLoading, refresh } = usePaymentRequests(
    {
      page,
      limit: LIMIT,
      text: text.trim() || undefined,
      status: Object.values(PaymentRequestStatus).filter((s) => s !== PaymentRequestStatus.CANCELLED),
    },
    MY_REQUESTS
  );

  // «?request=12» opens that one: the «paid» notification links here.
  const [linked, setLinked] = useState<number>();
  const { data: opened } = usePaymentRequest(linked, MY_REQUESTS);
  useEffect(() => {
    setLinked(Number(new URLSearchParams(window.location.search).get('request')) || undefined);
  }, []);
  useEffect(() => {
    if (!opened) return;
    setViewing(opened);
    setLinked(undefined);
  }, [opened]);

  return (
    <ProtectedRoute>
      <DashbaordLayout>
        <div className="flex grow flex-col space-y-3 overflow-hidden">
          <div className="ui-page-header">
            <div className="ui-page-icon">
              <IconCashBanknote className="size-6" />
            </div>
            <div className="min-w-0 flex-1 basis-48">
              <h1>درخواست پرداخت</h1>
              <p>برای هزینه‌ای که شرکت باید بپردازد درخواست ثبت کنید و پرداختش را همین‌جا پیگیری کنید.</p>
            </div>
            <Button className="gap-2" onClick={() => setFormOpen(true)}>
              <IconPlus className="size-4" />
              درخواست جدید
            </Button>
          </div>

          <div className="flex grow flex-col gap-2 overflow-auto ui-surface p-2 lg:p-3">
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
              data={data}
              error={error}
              isLoading={isLoading}
              isEmpty={(d) => !d?.items.length}
              emptyMessage={text.trim() ? 'درخواستی با این جستجو پیدا نشد' : 'هنوز درخواستی ثبت نکرده‌اید'}
              onRetry={refresh}
            >
              <PayableTable requests={data?.items ?? []} showStatus onView={setViewing} />

              {data?.meta && data.meta.pageCount > 1 && (
                <div className="pt-6">
                  <Pagination
                    itemPerPage={LIMIT}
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

        {formOpen && <RequestForm base={MY_REQUESTS} onClose={() => setFormOpen(false)} onSaved={refresh} />}
        {editing && (
          <RequestForm
            key={editing.id}
            base={MY_REQUESTS}
            editing={editing}
            onClose={() => setEditing(null)}
            onSaved={refresh}
          />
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
          />
        )}
      </DashbaordLayout>
    </ProtectedRoute>
  );
}
