import { useSwrHelper, useSwrMutationHelper } from '@/libs/api/api.hook.use-swr-helper';
import {
  deleteFetcher,
  fetcher,
  formDataFetcher,
  patchFetcher,
  postFetcher,
  putFetcher,
} from '@/libs/api/api.util.fetcher';
import { withQuery } from '@/libs/api/api.util.query';
import useSWR from 'swr';
import useSWRMutation from 'swr/mutation';
import {
  CashAccount,
  CashAttachment,
  CashBalance,
  CashCategory,
  CashCounterparty,
  CashDaily,
  CashMeta,
  CashTag,
  CashTransaction,
  CashTransactionLine,
  CashTransactionFilters,
  CashTransactionList,
  CreateCashTransactionDto,
  TasminoImportResult,
} from './cashbook.types';

const BASE = '/admin/cashbook';

export function useCashMeta() {
  return useSwrHelper(useSWR<CashMeta>(`${BASE}/meta`, fetcher));
}

export function useCashTransactions(filters?: CashTransactionFilters) {
  return useSwrHelper(
    useSWR<CashTransactionList>(
      // No filters: nothing to ask for yet.
      filters ? withQuery(`${BASE}/transactions`, filters as Record<string, never>) : null,
      fetcher,
    ),
  );
}

export function useCashBalances() {
  return useSwrHelper(
    useSWR<{ items: CashBalance[] }>(`${BASE}/balances`, fetcher),
  );
}

export function useCreateCashTransaction() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/transactions`,
      postFetcher<CreateCashTransactionDto, CashTransaction>,
    ),
  );
}

export function useUpdateCashTransaction() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/transactions/update`,
      (_key: string, { arg }: { arg: { id: number; body: CreateCashTransactionDto } }) =>
        patchFetcher<CreateCashTransactionDto, CashTransaction>(
          `${BASE}/transactions/${arg.id}`,
          { arg: arg.body },
        ),
    ),
  );
}

export function useVoidCashTransaction() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/transactions/void`,
      (_key: string, { arg }: { arg: { id: number; reason: string } }) =>
        postFetcher<{ reason: string }, CashTransaction>(
          `${BASE}/transactions/${arg.id}/void`,
          { arg: { reason: arg.reason } },
        ),
    ),
  );
}

/** Brings a voided transaction back into the books. */
export async function restoreCashTransaction(id: number) {
  await postFetcher<undefined, CashTransaction>(`${BASE}/transactions/${id}/restore`, { arg: undefined });
}

/** Removes a voided transaction for good, files included. */
export async function deleteCashTransaction(id: number) {
  await deleteFetcher<unknown>(`${BASE}/transactions/${id}`);
}

// --- lookups -----------------------------------------------------------------

export function useSaveCashAccount() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/accounts`,
      (_key: string, { arg }: { arg: Partial<CashAccount> & { id?: number } }) => {
        const { id, ...body } = arg;
        return id
          ? patchFetcher<unknown, CashAccount>(`${BASE}/accounts/${id}`, { arg: body })
          : postFetcher<unknown, CashAccount>(`${BASE}/accounts`, { arg: body });
      },
    ),
  );
}

export function useReorderCashAccounts() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/accounts/order`,
      putFetcher<{ ids: number[] }, { ok: boolean }>,
    ),
  );
}

export function useSaveCashCategory() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/categories`,
      (_key: string, { arg }: { arg: Partial<CashCategory> & { id?: number } }) => {
        const { id, ...body } = arg;
        return id
          ? patchFetcher<unknown, CashCategory>(`${BASE}/categories/${id}`, {
              arg: { ...body, code: undefined, direction: undefined },
            })
          : postFetcher<unknown, CashCategory>(`${BASE}/categories`, { arg: body });
      },
    ),
  );
}

export function useSaveCashCounterparty() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/counterparties`,
      (_key: string, { arg }: { arg: Partial<CashCounterparty> & { id?: number } }) => {
        const { id, ...body } = arg;
        return id
          ? patchFetcher<unknown, CashCounterparty>(`${BASE}/counterparties/${id}`, { arg: body })
          : postFetcher<unknown, CashCounterparty>(`${BASE}/counterparties`, { arg: body });
      },
    ),
  );
}

export function useSaveCashTag() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/tags`,
      (_key: string, { arg }: { arg: Partial<CashTag> & { id?: number } }) => {
        const { id, ...body } = arg;
        return id
          ? patchFetcher<unknown, CashTag>(`${BASE}/tags/${id}`, { arg: body })
          : postFetcher<unknown, CashTag>(`${BASE}/tags`, { arg: body });
      },
    ),
  );
}

export function useRemoveCashTag() {
  return useSwrMutationHelper(
    useSWRMutation(`${BASE}/tags/remove`, (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ ok: true }>(`${BASE}/tags/${arg}`),
    ),
  );
}

// --- account monitoring ------------------------------------------------------

export function useCashAccountDaily(id: number, from: string, to: string) {
  return useSwrHelper(
    useSWR<CashDaily>(withQuery(`${BASE}/accounts/${id}/daily`, { from, to }), fetcher),
  );
}

export function useReconcileCashAccount(id: number) {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/accounts/${id}/reconciliations`,
      postFetcher<{ date: string; bankBalance: number; note?: string }, unknown>,
    ),
  );
}

/** Records that the bank shows exactly what the books say at the end of `date`. */
export async function confirmCashBalance(id: number, date: string) {
  const daily = await fetcher<CashDaily>(withQuery(`${BASE}/accounts/${id}/daily`, { from: date, to: date }));
  const closing = daily.days.find((d) => d.date === date)?.closing ?? daily.closing;
  await postFetcher<{ date: string; bankBalance: number }, unknown>(`${BASE}/accounts/${id}/reconciliations`, {
    arg: { date, bankBalance: closing },
  });
}

export function useRemoveCashReconciliation(id: number) {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/accounts/${id}/reconciliations/remove`,
      (_key: string, { arg }: { arg: number }) =>
        deleteFetcher<{ ok: true }>(`${BASE}/accounts/${id}/reconciliations/${arg}`),
    ),
  );
}

// --- Tasmino import ------------------------------------------------------------

export function useImportTasmino() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/import/tasmino`,
      (_key: string, { arg }: { arg: { file: File; dryRun: boolean } }) => {
        const body = new FormData();
        body.append('file', arg.file);
        return formDataFetcher<TasminoImportResult>(
          `${BASE}/import/tasmino?dryRun=${arg.dryRun}`,
          { arg: body },
        );
      },
    ),
  );
}

/** Ticks a transaction (or one payment inside a batch) as matched or not; `null` clears it. */
export async function reviewCash(
  target: 'transactions' | 'transaction-lines',
  id: number,
  status: 'checked' | 'mismatch' | null,
) {
  await putFetcher<{ status: 'checked' | 'mismatch' | null }, unknown>(`${BASE}/${target}/${id}/review`, {
    arg: { status },
  });
}

export function useCashTransactionLines(id: number | null) {
  return useSwrHelper(
    useSWR<{ items: CashTransactionLine[] }>(
      id ? `${BASE}/transactions/${id}/lines` : null,
      fetcher,
    ),
  );
}

// --- attachments ---------------------------------------------------------------

export function useCashAttachments(id: number | null) {
  return useSwrHelper(
    useSWR<{ items: CashAttachment[] }>(
      id ? `${BASE}/transactions/${id}/attachments` : null,
      fetcher,
    ),
  );
}

export function useUploadCashAttachment() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/transactions/attachments/upload`,
      (_key: string, { arg }: { arg: { id: number; file: File } }) => {
        const body = new FormData();
        body.append('file', arg.file);
        return formDataFetcher<CashAttachment>(
          `${BASE}/transactions/${arg.id}/attachments`,
          { arg: body },
        );
      },
    ),
  );
}

export function useRemoveCashAttachment() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/transactions/attachments/remove`,
      (_key: string, { arg }: { arg: { id: number; attachmentId: number } }) =>
        deleteFetcher<{ ok: true }>(
          `${BASE}/transactions/${arg.id}/attachments/${arg.attachmentId}`,
        ),
    ),
  );
}

// --- the finance team's Telegram group ---------------------------------------

export interface CashTelegram {
  botReady: boolean;
  group: { title: string } | null;
}

/** While no group is connected it keeps asking, so the page notices when one is. */
export function useCashTelegram() {
  return useSwrHelper(
    useSWR<CashTelegram>(`${BASE}/telegram`, fetcher, {
      refreshInterval: (data) => (data?.botReady && !data.group ? 5000 : 0),
    }),
  );
}

export function useCashTelegramLink() {
  return useSwrMutationHelper(
    useSWRMutation(`${BASE}/telegram/link`, postFetcher<Record<string, never>, { url: string }>),
  );
}

export function useCashTelegramTest() {
  return useSwrMutationHelper(
    useSWRMutation(`${BASE}/telegram/test`, postFetcher<Record<string, never>, { success: boolean }>),
  );
}

export function useCashTelegramDisconnect() {
  return useSwrMutationHelper(
    useSWRMutation(`${BASE}/telegram`, (url: string) => deleteFetcher<CashTelegram>(url)),
  );
}

// --- who may register recurring expenses from their own panel -----------------

export interface RecurringRegistrar {
  id: number;
  name: string | null;
  personnelCode: string | null;
  jobTitle: string | null;
  profilePicture: string | null;
}

export const RECURRING_ACCESS = `${BASE}/recurring-access`;

export function useRecurringRegistrars() {
  return useSwrHelper(useSWR<{ items: RecurringRegistrar[] }>(RECURRING_ACCESS, fetcher));
}

export function useSetRecurringRegistrars() {
  return useSwrMutationHelper(
    useSWRMutation(RECURRING_ACCESS, putFetcher<{ userIds: number[] }, { items: RecurringRegistrar[] }>),
  );
}
