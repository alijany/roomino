'use client';

import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button, Modal } from '@/ui/atoms';
import {
  IconArrowBackUp,
  IconArrowsExchange,
  IconBuildingBank,
  IconCalendar,
  IconCreditCard,
  IconId,
  IconHash,
  IconReceipt,
  IconPencil,
  IconTag,
  IconTrash,
  IconUser,
  IconUserCheck,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import { ReactNode } from 'react';
import { KIND_LABELS, MONTH_NAMES } from './cashbook.constants';
import { CategoryIcon } from './cashbook.icons';
import { useCashTransactionLines } from './cashbook.api';
import { TransactionAttachments } from './cashbook.component.attachments';
import { CashKind, CashTransaction } from './cashbook.types';
import { jalaliDate } from './cashbook.util';

const HERO: Record<CashKind, { bg: string; text: string; sign: string }> = {
  in: { bg: 'from-emerald-50 to-white', text: 'text-emerald-600', sign: '+' },
  out: { bg: 'from-rose-50 to-white', text: 'text-rose-600', sign: '−' },
  transfer: { bg: 'from-slate-100 to-white', text: 'text-slate-700', sign: '' },
};

function Cell({
  icon,
  label,
  sub,
  children,
}: {
  icon: ReactNode;
  label: string;
  sub?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 bg-white px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-xs text-slate-400">
        {icon}
        {label}
      </div>
      <div className="mt-1 break-words text-sm font-medium text-slate-800">{children}</div>
      {sub && <div className="mt-0.5 break-words text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

/** Everything recorded about one transaction. */
export function TransactionDetails({
  tx,
  onClose,
  onEdit,
  onRestore,
  onDelete,
}: {
  tx: CashTransaction | null;
  onClose: () => void;
  onEdit?: (tx: CashTransaction) => void;
  /** Offered on a voided transaction: put it back in the books. */
  onRestore?: (tx: CashTransaction) => void;
  /** Offered on a voided transaction: remove it for good. */
  onDelete?: (tx: CashTransaction) => void;
}) {
  const hero = tx ? HERO[tx.kind] : HERO.out;
  const lines = useCashTransactionLines(tx?.fromTasmino ? tx.id : null);

  return (
    <Modal isOpen={!!tx} onClose={onClose} className="overflow-hidden bg-white lg:min-w-[480px]">
      {tx && (
        <div className="flex max-h-[90vh] min-h-0 flex-col">
          <div className={`relative shrink-0 bg-gradient-to-b ${hero.bg} px-4 pb-2 pt-3`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">جزئیات تراکنش</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن"
                className="flex size-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-white hover:text-slate-600"
              >
                <IconX className="size-5" />
              </button>
            </div>

            <div className="flex items-baseline justify-center gap-1.5">
              <span dir="ltr" className={`text-2xl font-bold tabular-nums ${hero.text}`}>
                {formatMoney(tx.amount, { withUnit: false })}
              </span>
              <span className="text-xs text-slate-400">تومان</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <Badge tone="neutral">{KIND_LABELS[tx.kind]}</Badge>
              <Badge tone={tx.official ? 'success' : 'warning'}>{tx.official ? 'رسمی' : 'غیررسمی'}</Badge>
              {tx.voided && <Badge tone="muted">باطل‌شده</Badge>}
            </div>
          </div>

          <div className="min-h-0 grow space-y-2.5 overflow-y-auto px-4 py-3">
            <div className="grid shrink-0 grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-100 bg-slate-100 [&>*:last-child:nth-child(odd)]:col-span-2">
              <Cell
                icon={<IconCalendar className="size-3.5" />}
                label="تاریخ"
                sub={`مربوط به ${MONTH_NAMES[tx.periodMonth - 1]} ${tx.periodYear.toLocaleString('fa-IR', {
                  useGrouping: false,
                })}`}
              >
                {jalaliDate(tx.date)}
              </Cell>

              {tx.kind === 'transfer' ? (
                <Cell icon={<IconArrowsExchange className="size-3.5" />} label="انتقال">
                  {tx.account.name}
                  <span className="mx-2 text-slate-400">←</span>
                  {tx.toAccount?.name ?? '—'}
                </Cell>
              ) : (
                <Cell icon={<IconBuildingBank className="size-3.5" />} label="حساب">
                  {tx.account.name}
                </Cell>
              )}

              {tx.kind !== 'transfer' && (
                <Cell
                  icon={<CategoryIcon group={tx.category?.groupName} />}
                  label="سرفصل"
                  sub={tx.category && `${tx.category.groupName} · ${tx.category.code}`}
                >
                  {tx.category?.name ?? '—'}
                </Cell>
              )}

              {tx.kind !== 'transfer' && (tx.counterparty || tx.payeeName) && (
                <Cell icon={<IconUser className="size-3.5" />} label="طرف حساب">
                  {tx.counterparty?.name ?? tx.payeeName}
                </Cell>
              )}

              {tx.accountNumber && (
                <Cell icon={<IconCreditCard className="size-3.5" />} label="شماره حساب">
                  <span dir="ltr" className="font-mono">
                    {tx.accountNumber}
                  </span>
                </Cell>
              )}

              {tx.nationalId && (
                <Cell icon={<IconId className="size-3.5" />} label="کد / شناسه ملی">
                  <span dir="ltr" className="font-mono">
                    {tx.nationalId}
                  </span>
                </Cell>
              )}

              {tx.createdBy && (
                <Cell icon={<IconUserCheck className="size-3.5" />} label="ثبت‌کننده">
                  {tx.createdBy.name || '—'}
                </Cell>
              )}

              {tx.paymentRequest && (
                <Cell icon={<IconReceipt className="size-3.5" />} label="درخواست پرداخت">
                  <Link href={`/admin/finance/queue?request=${tx.paymentRequest.id}`} className="hover:underline">
                    {tx.paymentRequest.title}
                  </Link>
                </Cell>
              )}

              {tx.reference && (
                <Cell icon={<IconHash className="size-3.5" />} label="شمارهٔ پیگیری / فاکتور">
                  <span dir="ltr" className="font-mono">
                    {tx.reference}
                  </span>
                </Cell>
              )}

              {tx.tags.length > 0 && (
                <Cell icon={<IconTag className="size-3.5" />} label="برچسب‌ها">
                  <span className="flex flex-wrap gap-1.5">
                    {tx.tags.map((tag) => (
                      <Badge key={tag.id} tone="neutral" withDot={false}>
                        {tag.name}
                      </Badge>
                    ))}
                  </span>
                </Cell>
              )}
            </div>

            {tx.description && (
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <div className="mb-1 text-xs text-slate-400">شرح</div>
                <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{tx.description}</p>
              </div>
            )}

            {tx.fromTasmino && (lines.data?.items.length ?? 0) > 0 && (
              <div className="rounded-xl border border-slate-100">
                <div className="border-b border-slate-100 px-4 py-2 text-xs text-slate-400">
                  پرداخت‌های این ردیف ({(lines.data?.items.length ?? 0).toLocaleString('fa-IR')})
                </div>
                <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
                  {lines.data?.items.map((line) => (
                    <li key={line.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 truncate text-slate-700" title={line.payee ?? ''}>
                        {line.payee || '—'}
                      </span>
                      <span dir="ltr" className="shrink-0 font-semibold tabular-nums text-slate-800">
                        {formatMoney(line.amount, { withUnit: false })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <TransactionAttachments transactionId={tx.id} canEdit={!tx.voided} />

            {tx.voided && (
              <div className="rounded-xl bg-rose-50 p-4">
                <div className="mb-1 text-xs text-rose-400">دلیل ابطال</div>
                <p className="text-sm leading-7 text-rose-700">{tx.voidReason || '—'}</p>
              </div>
            )}
          </div>

          <div className="flex shrink-0 gap-3 border-t border-slate-100 px-4 py-3">
            {onEdit && !tx.voided && (
              <Button className="flex-1 gap-2" onClick={() => onEdit(tx)}>
                <IconPencil className="size-4" />
                ویرایش
              </Button>
            )}
            {onDelete && tx.voided && !tx.fromTasmino && (
              <Button variant="outline" className="gap-2 text-rose-600" onClick={() => onDelete(tx)}>
                <IconTrash className="size-4" />
                حذف
              </Button>
            )}
            {onRestore && tx.voided && (
              <Button className="flex-1 gap-2" onClick={() => onRestore(tx)}>
                <IconArrowBackUp className="size-4" />
                بازگردانی
              </Button>
            )}
            <Button variant="ghost" className="flex-1 bg-slate-100" onClick={onClose}>
              بستن
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
