import { useSwrHelper, useSwrMutationHelper } from '@/libs/api/api.hook.use-swr-helper';
import {
  deleteFetcher,
  fetcher,
  patchFetcher,
  postFetcher,
} from '@/libs/api/api.util.fetcher';
import { withQuery } from '@/libs/api/api.util.query';
import useSWR from 'swr';
import useSWRMutation from 'swr/mutation';
import {
  CashAccount,
  CashBalance,
  CashCategory,
  CashCounterparty,
  CashDaily,
  CashMeta,
  CashTag,
  CashTransaction,
  CashTransactionFilters,
  CashTransactionList,
  CreateCashTransactionDto,
  ImportResult,
  ImportRow,
  MonthlyReport,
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

export function useCashMonthlyReport(params: {
  year: number;
  tagId?: number;
  official?: boolean;
}) {
  return useSwrHelper(
    useSWR<MonthlyReport>(
      withQuery(`${BASE}/reports/monthly`, params as unknown as Record<string, never>),
      fetcher,
    ),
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

export function useImportCash() {
  return useSwrMutationHelper(
    useSWRMutation(
      `${BASE}/import`,
      postFetcher<{ rows: ImportRow[]; dryRun: boolean }, ImportResult>,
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
