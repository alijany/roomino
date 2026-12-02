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
      withQuery(`${BASE}/transactions`, filters as Record<string, never>),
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
