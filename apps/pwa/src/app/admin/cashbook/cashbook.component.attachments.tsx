'use client';

import { Button, Modal } from '@/ui/atoms';
import { ConfirmModal } from '@/ui/molecules/confirm-modal';
import { IconFileTypePdf, IconPaperclip, IconPhoto, IconTrash, IconX } from '@tabler/icons-react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useCashAttachments, useRemoveCashAttachment, useUploadCashAttachment } from './cashbook.api';

export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
const MAX_BYTES = 10 * 1024 * 1024;

const size = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString('fa-IR', {
        maximumFractionDigits: 1,
      })} مگابایت`
    : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('fa-IR')} کیلوبایت`;

/** Whether a file is fit to attach; says why not through a toast. */
export function acceptAttachment(file: File) {
  if (!ATTACHMENT_ACCEPT.split(',').includes(file.type)) {
    toast.error(`«${file.name}» تصویر یا PDF نیست`);
    return false;
  }
  if (file.size > MAX_BYTES) {
    toast.error(`«${file.name}» بیشتر از ۱۰ مگابایت است`);
    return false;
  }
  return true;
}

const canDecode = (file: File) =>
  new Promise<boolean>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });

/**
 * What may be attached out of what was picked, dropped or pasted: right type
 * and size, and an image that actually opens. A screenshot pasted from the
 * clipboard arrives named «image.png», so it gets a name that tells it apart.
 */
export async function takeFiles(files: File[]) {
  const ok: File[] = [];
  for (const file of files.filter(acceptAttachment)) {
    if (file.type.startsWith('image/') && !(await canDecode(file))) {
      toast.error(`«${file.name}» تصویر سالمی نیست`);
      continue;
    }
    ok.push(
      /^image\.\w+$/.test(file.name)
        ? new File([file], `تصویر-${Date.now()}-${ok.length + 1}.${file.name.split('.').pop()}`, { type: file.type })
        : file
    );
  }
  return ok;
}

/** A small preview: the picture itself for an image, an icon for a PDF. */
export function Thumb({ file, url, mime }: { file?: File; url?: string | null; mime: string }) {
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    if (!file || !mime.startsWith('image/')) return;
    const made = URL.createObjectURL(file);
    setLocal(made);
    return () => URL.revokeObjectURL(made);
  }, [file, mime]);

  const [big, setBig] = useState(false);
  const src = local ?? (mime.startsWith('image/') ? url : null);
  if (src) {
    return (
      <>
        <button
          type="button"
          onClick={() => setBig(true)}
          aria-label="نمایش بزرگ‌تر"
          title="نمایش بزرگ‌تر"
          className="shrink-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            className="size-10 rounded-lg border border-slate-200 object-cover transition hover:opacity-80"
          />
        </button>
        <Modal isOpen={big} onClose={() => setBig(false)} className="bg-white p-3 lg:max-w-3xl">
          <div className="relative">
            <Button
              variant="outline"
              className="absolute start-2 top-2 !px-2"
              onClick={() => setBig(false)}
              aria-label="بستن"
            >
              <IconX className="size-5" />
            </Button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="mx-auto max-h-[80vh] w-auto max-w-full rounded-lg object-contain" />
          </div>
        </Modal>
      </>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
      {mime === 'application/pdf' ? (
        <IconFileTypePdf className="size-5 text-rose-500" />
      ) : (
        <IconPhoto className="size-5 text-sky-500" />
      )}
    </span>
  );
}

/**
 * Takes files dropped on it, and — while it is on screen — files pasted from
 * the clipboard (a screenshot, say). Paste only counts when it carries files,
 * so typing and pasting text elsewhere is left alone.
 */
export function FileDropZone({
  onFiles,
  children,
  className = '',
}: {
  onFiles: (files: File[]) => void;
  children: ReactNode;
  className?: string;
}) {
  const [over, setOver] = useState(false);
  const handler = useRef(onFiles);
  handler.current = onFiles;

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      takeFiles(files).then((ok) => ok.length && handler.current(ok));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  return (
    <div
      className={`${className} transition ${over ? 'border-brand-400 bg-brand-50/50' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        takeFiles(Array.from(e.dataTransfer.files)).then((ok) => ok.length && handler.current(ok));
      }}
    >
      {children}
    </div>
  );
}

export const DROP_HINT = 'فایل را اینجا رها کنید یا با Ctrl+V بچسبانید.';

/** The button that opens the file chooser. */
export function AttachButton({ onFiles, busy }: { onFiles: (files: File[]) => void; busy?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ATTACHMENT_ACCEPT}
        onChange={(e) => {
          takeFiles(Array.from(e.target.files ?? [])).then((ok) => ok.length && onFiles(ok));
          e.target.value = '';
        }}
      />
      <Button variant="outline" size="sm" className="gap-1.5" disabled={busy} onClick={() => input.current?.click()}>
        <IconPaperclip className="size-4" />
        {busy ? 'در حال بارگذاری...' : 'افزودن ضمیمه'}
      </Button>
    </>
  );
}

/** Receipts and invoices kept with a saved transaction. */
export function TransactionAttachments({
  transactionId,
  canEdit = true,
}: {
  transactionId: number;
  canEdit?: boolean;
}) {
  const list = useCashAttachments(transactionId);
  const upload = useUploadCashAttachment();
  const remove = useRemoveCashAttachment();
  const items = list.data?.items ?? [];
  const [removing, setRemoving] = useState<{ id: number; filename: string } | null>(null);

  const add = async (files: File[]) => {
    try {
      for (const file of files) await upload.submit({ id: transactionId, file });
      list.refresh();
    } catch (error) {
      toast.error((error as Error)?.message ?? 'بارگذاری انجام نشد');
    }
  };

  const drop = async (attachmentId: number) => {
    try {
      await remove.submit({ id: transactionId, attachmentId });
      list.refresh();
      setRemoving(null);
    } catch (error) {
      toast.error((error as Error)?.message ?? 'حذف انجام نشد');
    }
  };

  if (!canEdit && !items.length) return null;

  const body = (
    <>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="text-xs text-slate-400">
          ضمیمه‌ها
          {items.length ? ` (${items.length.toLocaleString('fa-IR')})` : ''}
        </span>
        {canEdit && <AttachButton onFiles={add} busy={upload.isLoading} />}
      </div>
      {items.length > 0 ? (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {items.map((file) => (
            <li key={file.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Thumb url={file.url} mime={file.mimeType} />
              <div className="min-w-0 flex-1">
                {file.url ? (
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate font-medium text-slate-800 hover:text-brand-700"
                  >
                    {file.filename}
                  </a>
                ) : (
                  <span className="block truncate text-slate-500">{file.filename}</span>
                )}
                <span className="text-xs text-slate-400">{size(file.sizeBytes)}</span>
              </div>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="!px-2 text-rose-500"
                  aria-label="حذف"
                  title="حذف"
                  disabled={remove.isLoading}
                  onClick={() => setRemoving(file)}
                >
                  <IconTrash className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-3 pb-2 text-xs text-slate-400">{canEdit ? DROP_HINT : 'ضمیمه‌ای نیست.'}</div>
      )}
      <ConfirmModal
        isOpen={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && drop(removing.id)}
        title="حذف ضمیمه"
        message={removing ? `«${removing.filename}» حذف شود؟` : ''}
        confirmButtonText="حذف"
        isLoading={remove.isLoading}
        className="lg:!min-w-[420px]"
      />
    </>
  );

  return canEdit ? (
    <FileDropZone onFiles={add} className="rounded-xl border border-slate-100">
      {body}
    </FileDropZone>
  ) : (
    <div className="rounded-xl border border-slate-100">{body}</div>
  );
}
