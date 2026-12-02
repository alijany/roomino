'use client';

import { formatMoney } from '@/libs/format/format.util';
import { Badge, Button, Modal } from '@/ui/atoms';
import {
  IconArrowsExchange,
  IconBuildingBank,
  IconCalendar,
  IconHash,
  IconReceipt,
  IconPencil,
  IconTag,
  IconUser,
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

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-400">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-slate-400">{label}</div>
        <div className="mt-0.5 break-words text-sm font-medium text-slate-800">{children}</div>
      </div>
    </div>
  );
}

/** Everything recorded about one transaction. */
export function TransactionDetails({
  tx,
  onClose,
  onEdit,
}: {
  tx: CashTransaction | null;
  onClose: () => void;
  onEdit?: (tx: CashTransaction) => void;
}) {
  const hero = tx ? HERO[tx.kind] : HERO.out;
  const lines = useCashTransactionLines(tx?.fromTasmino ? tx.id : null);

  return (
    <Modal isOpen={!!tx} onClose={onClose} className="overflow-hidden bg-white lg:min-w-[480px]">
      {tx && (
        <div className="flex max-h-[90vh] min-h-0 flex-col">
          <div className={`relative shrink-0 bg-gradient-to-b ${hero.bg} px-5 pb-5 pt-4`}>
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

            <div className="mt-3 flex flex-col items-center gap-2 text-center">
              <div dir="ltr" className={`mt-1 text-3xl font-bold tabular-nums ${hero.text}`}>
                {formatMoney(tx.amount, { withUnit: false })}
              </div>
              <div className="text-xs text-slate-400">تومان</div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <Badge tone="neutral">{KIND_LABELS[tx.kind]}</Badge>
                <Badge tone={tx.official ? 'success' : 'warning'}>{tx.official ? 'رسمی' : 'غیررسمی'}</Badge>
                {tx.voided && <Badge tone="muted">باطل‌شده</Badge>}
              </div>
            </div>
          </div>

          <div className="min-h-0 grow space-y-3 overflow-y-auto p-4">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              <Row icon={<IconCalendar className="size-4" />} label="تاریخ">
                {jalaliDate(tx.date)}
                <span className="ms-2 text-xs font-normal text-slate-400">
                  مربوط به {MONTH_NAMES[tx.periodMonth - 1]}{' '}
                  {tx.periodYear.toLocaleString('fa-IR', { useGrouping: false })}
                </span>
              </Row>

              {tx.kind === 'transfer' ? (
                <Row icon={<IconArrowsExchange className="size-4" />} label="انتقال">
                  {tx.account.name}
                  <span className="mx-2 text-slate-400">←</span>
                  {tx.toAccount?.name ?? '—'}
                </Row>
              ) : (
                <Row icon={<IconBuildingBank className="size-4" />} label="حساب">
                  {tx.account.name}
                </Row>
              )}

              {tx.kind !== 'transfer' && (
                <Row icon={<CategoryIcon group={tx.category?.groupName} />} label="سرفصل">
                  {tx.category ? (
                    <>
                      {tx.category.name}
                      <span className="ms-2 text-xs font-normal text-slate-400">
                        {tx.category.groupName} · {tx.category.code}
                      </span>
                    </>
                  ) : (
                    '—'
                  )}
                </Row>
              )}

              {tx.kind !== 'transfer' && tx.counterparty && (
                <Row icon={<IconUser className="size-4" />} label="طرف حساب">
                  {tx.counterparty?.name}
                </Row>
              )}

              {tx.paymentRequest && (
                <Row icon={<IconReceipt className="size-4" />} label="درخواست پرداخت">
                  <Link href={`/dashboard/finance/requests/${tx.paymentRequest.id}`} className="hover:underline">
                    {tx.paymentRequest.title}
                  </Link>
                </Row>
              )}

              {tx.reference && (
                <Row icon={<IconHash className="size-4" />} label="شمارهٔ پیگیری / فاکتور">
                  <span dir="ltr" className="font-mono">
                    {tx.reference}
                  </span>
                </Row>
              )}

              {tx.tags.length > 0 && (
                <Row icon={<IconTag className="size-4" />} label="برچسب‌ها">
                  <span className="flex flex-wrap gap-1.5">
                    {tx.tags.map((tag) => (
                      <Badge key={tag.id} tone="neutral" withDot={false}>
                        {tag.name}
                      </Badge>
                    ))}
                  </span>
                </Row>
              )}
            </div>

            {tx.description && (
              <div className="rounded-xl bg-slate-50 p-4">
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

          <div className="flex shrink-0 gap-3 border-t border-slate-100 p-4">
            {onEdit && !tx.voided && (
              <Button className="flex-1 gap-2" onClick={() => onEdit(tx)}>
                <IconPencil className="size-4" />
                ویرایش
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
