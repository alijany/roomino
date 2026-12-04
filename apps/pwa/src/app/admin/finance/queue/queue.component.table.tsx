'use client';

import { Thumb } from '@/app/admin/cashbook/cashbook.component.attachments';
import { StatusBadge } from '@/app/admin/finance/finance.component.status-badge';
import { Currency, PaymentRequest, PaymentRequestStatus } from '@/app/admin/finance/finance.types';
import { formatJalali, formatRequestAmount } from '@/app/admin/finance/finance.util';
import { formatMoney } from '@/libs/format/format.util';
import { Button } from '@/ui/atoms';
import { PersonLabel, Table, TableColumn } from '@/ui/molecules';
import { IconKeyboard, IconRepeat, IconWorld } from '@tabler/icons-react';

/** What was typed about it; a title made up for a bare picture does not count. */
const describe = (row: PaymentRequest) => (row.title === 'درخواست پرداخت' && !row.description ? null : row.title);

export const canBePaid = (row: PaymentRequest) => row.status === PaymentRequestStatus.APPROVED;

/** The day the money last moved, for a request that is fully paid. */
export const paidOn = (row: PaymentRequest) =>
  row.status === PaymentRequestStatus.PAID ? row.transactions?.at(-1)?.date ?? row.paidAt : undefined;

/** A payable can be changed or removed until money moves on it. */
export const canChange = (row: PaymentRequest) => canBePaid(row) && !row.transactions.length;

/** The first file, or how it was entered, in a slot every row keeps so the texts line up. */
function FileSlot({ row }: { row: PaymentRequest }) {
  const file = row.files?.[0];
  if (!file) {
    const Icon = row.link ? IconWorld : row.recurring ? IconRepeat : IconKeyboard;
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-50">
        <Icon className="size-5 text-slate-400" />
      </span>
    );
  }

  return (
    // Looking at the file must not open the request behind it.
    <div className="flex shrink-0" onClick={(e) => e.stopPropagation()}>
      {file.mimeType.startsWith('image/') ? (
        <Thumb url={file.url} mime={file.mimeType} />
      ) : (
        <a href={file.url} target="_blank" rel="noreferrer" aria-label="باز کردن فایل">
          <Thumb mime={file.mimeType} />
        </a>
      )}
    </div>
  );
}

function Title({ row }: { row: PaymentRequest }) {
  const files = row.files ?? [];
  const text = describe(row);
  const fallback = files[0]?.mimeType.startsWith('image/') ? 'رسید تصویری' : files[0] ? 'فایل ضمیمه' : 'بدون شرح';

  return (
    <div className="flex min-w-56 max-w-sm items-center gap-3">
      <FileSlot row={row} />
      <div className="min-w-0">
        <div
          className={`line-clamp-2 ${text ? 'font-medium text-slate-800' : 'text-slate-500'}`}
          title={text ?? undefined}
        >
          {text ?? fallback}
        </div>
        {files.length > 1 && <div className="text-xs text-slate-400">{files.length.toLocaleString('fa-IR')} فایل</div>}
      </div>
    </div>
  );
}

export function PayableTable({
  requests,
  showStatus,
  onPay,
  onView,
}: {
  requests: PaymentRequest[];
  showStatus: boolean;
  /** Absent on one's own list: no paying, and no «who asked» column. */
  onPay?: (request: PaymentRequest) => void;
  onView: (request: PaymentRequest) => void;
}) {
  const columns: TableColumn<PaymentRequest>[] = [
    {
      key: 'title',
      header: 'شرح',
      render: (row) => <Title row={row} />,
    },
    {
      key: 'amount',
      header: 'مبلغ (تومان)',
      render: (row) => {
        const paid = (row.transactions ?? []).reduce((sum, t) => sum + t.amount, 0);
        return (
          <div className="flex flex-col gap-0.5">
            {Number(row.amountMinor) ? (
              <span className="whitespace-nowrap font-semibold tabular-nums text-slate-800">
                {/* The header carries the unit; a foreign amount keeps its own. */}
                {row.currency === Currency.IRR
                  ? formatMoney(row.amountMinor, { withUnit: false })
                  : formatRequestAmount(row)}
              </span>
            ) : (
              <span className="text-slate-400">نامشخص</span>
            )}
            {paid > 0 && canBePaid(row) && (
              <span className="whitespace-nowrap text-xs text-amber-600">
                پرداخت‌شده: {formatMoney(paid, { withUnit: false })}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'requester',
      header: 'ثبت‌کننده',
      render: (row) => (
        <PersonLabel
          name={row.requester?.name}
          picture={row.requester?.profilePicture}
          fallback="—"
          avatarClassName="size-7"
        />
      ),
    },
    {
      key: 'created',
      header: 'تاریخ ایجاد',
      render: (row) => <span className="tabular-nums text-slate-600">{formatJalali(row.created_at)}</span>,
    },
  ];

  if (!onPay) {
    columns.splice(
      columns.findIndex((c) => c.key === 'requester'),
      1
    );
  }

  // Nothing ready to pay needs its status told.
  if (showStatus) {
    columns.push({
      key: 'status',
      header: 'وضعیت',
      render: (row) => <StatusBadge status={row.status} />,
    });
  }

  columns.push({
    key: 'actions',
    header: 'عملیات',
    headerClassName: 'text-left',
    render: (row) => (
      <div className="flex justify-end gap-1.5">
        {onPay && canBePaid(row) && (
          <Button
            size="sm"
            className="min-w-28"
            onClick={(event) => {
              event.stopPropagation();
              onPay(row);
            }}
          >
            پرداخت
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            onView(row);
          }}
        >
          مشاهده
        </Button>
      </div>
    ),
  });

  return <Table columns={columns} rows={requests} rowKey={(row) => row.id} onRowClick={onView} />;
}
