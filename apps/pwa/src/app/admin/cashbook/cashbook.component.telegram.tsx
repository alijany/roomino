'use client';

import { Button } from '@/ui/atoms';
import { DataView } from '@/ui/molecules';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconBrandTelegram } from '@tabler/icons-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCashTelegram,
  useCashTelegramDisconnect,
  useCashTelegramLink,
  useCashTelegramTest,
} from './cashbook.api';

/** The finance team's Telegram group that hears about new payment requests. */
export function CashTelegramSettings() {
  const telegram = useCashTelegram();
  const link = useCashTelegramLink();
  const test = useCashTelegramTest();
  const disconnect = useCashTelegramDisconnect();
  const [confirming, setConfirming] = useState(false);

  const fail = (error: unknown) => toast.error((error as Error)?.message ?? 'انجام نشد');

  const connect = async () => {
    // Opened before the request, or the browser blocks it as a popup.
    const tab = window.open('', '_blank');
    try {
      const { url } = (await link.submit({}))!;
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (error) {
      tab?.close();
      fail(error);
    }
  };

  return (
    <DataView data={telegram.data} error={telegram.error} isLoading={telegram.isLoading} onRetry={telegram.refresh}>
      <div className="max-w-xl space-y-3 rounded-xl border border-slate-200 p-4">
        <div className="flex items-start gap-3">
          <IconBrandTelegram className="size-6 shrink-0 text-sky-500" />
          <div className="min-w-0">
            <div className="font-medium text-slate-800">گروه تلگرام مالی</div>
            <p className="text-sm leading-7 text-slate-500">
              درخواست‌های پرداخت جدید و سررسید هزینه‌های دوره‌ای در گروه اعلام می‌شوند.
            </p>
          </div>
        </div>

        {!telegram.data?.botReady ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            ربات تلگرام هنوز تنظیم نشده است. مدیر سامانه باید آن را در تنظیمات سایت وارد کند.
          </p>
        ) : telegram.data.group ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="me-auto text-sm text-emerald-700">وصل به «{telegram.data.group.title}»</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                test
                  .submit({})
                  .then(() => toast.success('پیام آزمایشی فرستاده شد'))
                  .catch(fail)
              }
            >
              پیام آزمایشی
            </Button>
            <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setConfirming(true)}>
              قطع اتصال
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Button onClick={connect}>اتصال گروه</Button>
            <p className="text-xs leading-6 text-slate-400">
              تلگرام باز می‌شود؛ گروه تیم مالی را انتخاب کنید. همهٔ اعضای گروه این پیام‌ها را می‌بینند.
            </p>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          try {
            await disconnect.submit();
            telegram.refresh();
            setConfirming(false);
          } catch (error) {
            fail(error);
          }
        }}
        title="قطع اتصال گروه"
        message="دیگر درخواست‌های جدید در گروه اعلام نمی‌شوند."
        confirmButtonText="قطع اتصال"
        className="lg:!min-w-[420px]"
      />
    </DataView>
  );
}
