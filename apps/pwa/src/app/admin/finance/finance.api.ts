import { useSwrHelper, useSwrMutationHelper } from '@/libs/api/api.hook.use-swr-helper';
import { deleteFetcher, fetcher, patchFetcher, postFetcher } from '@/libs/api/api.util.fetcher';
import { withQuery } from '@/libs/api/api.util.query';
import useSWR, { useSWRConfig } from 'swr';
import useSWRMutation from 'swr/mutation';
import {
  CreateRecurringDto,
  PaginationMeta,
  PaymentRequest,
  PaymentRequestDto,
  RecurringExpense,
  RecurringFilterDto,
  RecurringPayment,
  RequestFilterDto,
} from './finance.types';

// --- requests ---------------------------------------------------------------

/** Finance works on every request; anyone else only on their own. */
export const REQUESTS = '/finance/requests';
export const MY_REQUESTS = '/finance/my-requests';

const DUE_COUNT_KEY = '/admin/finance/recurring/due-count';
const READY_COUNT_KEY = '/finance/requests/ready-count';

/** Raising, paying or removing a request can change the menu badges. */
function useRefreshDueCount() {
  const { mutate } = useSWRConfig();
  return () => {
    void mutate(DUE_COUNT_KEY);
    void mutate(READY_COUNT_KEY);
  };
}

/** How many payment requests are waiting to be paid. Off unless `enabled`. */
export function useReadyRequestCount(enabled = true) {
  return useSwrHelper(
    useSWR<{ count: number }>(enabled ? READY_COUNT_KEY : null, fetcher, {
      refreshInterval: 60_000,
    })
  );
}

export function usePaymentRequests(filters?: RequestFilterDto, base = REQUESTS) {
  return useSwrHelper(
    useSWR<{ items: PaymentRequest[]; meta: PaginationMeta }>(
      withQuery(base, filters as Record<string, never>),
      fetcher
    )
  );
}

export function usePaymentRequest(id?: number, base = REQUESTS) {
  return useSwrHelper(useSWR<PaymentRequest>(id ? `${base}/${id}` : null, fetcher));
}

export function useCreateRequest(base = REQUESTS) {
  const onSuccess = useRefreshDueCount();
  return useSwrMutationHelper(useSWRMutation(base, postFetcher<PaymentRequestDto, PaymentRequest>, { onSuccess }));
}

export function useUpdateRequest(base = REQUESTS) {
  return useSwrMutationHelper(
    useSWRMutation(`${base}/update`, (_key: string, { arg }: { arg: { id: number; data: PaymentRequestDto } }) =>
      patchFetcher<PaymentRequestDto, PaymentRequest>(`${base}/${arg.id}`, { arg: arg.data })
    )
  );
}

export function useRemoveRequest(base = REQUESTS) {
  const onSuccess = useRefreshDueCount();
  return useSwrMutationHelper(
    useSWRMutation(
      `${base}/remove`,
      (_key: string, { arg }: { arg: number }) => deleteFetcher<{ success: boolean }>(`${base}/${arg}`),
      { onSuccess }
    )
  );
}

export function useLinkCashTransaction() {
  const refreshDueCount = useRefreshDueCount();
  const { mutate } = useSWRConfig();
  // The paid request is put in the cache, so reopening it shows what is left.
  const onSuccess = (request: PaymentRequest) => {
    refreshDueCount();
    void mutate(`/finance/requests/${request.id}`, request, { revalidate: false });
  };
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/transactions',
      (_key: string, { arg }: { arg: { id: number; cashTransactionId: number; settles: boolean } }) =>
        postFetcher<{ cashTransactionId: number; settles: boolean }, PaymentRequest>(
          `/finance/requests/${arg.id}/transactions`,
          { arg: { cashTransactionId: arg.cashTransactionId, settles: arg.settles } }
        ),
      { onSuccess }
    )
  );
}

export function useUploadAttachment(base = REQUESTS) {
  return useSwrMutationHelper(
    useSWRMutation(`${base}/upload`, (_key: string, { arg }: { arg: { id: number; file: File } }) => {
      const formData = new FormData();
      formData.append('file', arg.file);
      // Not postFetcher: multipart must not carry a JSON content-type header.
      return fetcher<{ id: number }>(`${base}/${arg.id}/attachments`, { method: 'POST', body: formData });
    })
  );
}

export function useDeleteAttachment(base = REQUESTS) {
  return useSwrMutationHelper(
    useSWRMutation(`${base}/attachments`, (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ success: boolean }>(`${base}/attachments/${arg}`)
    )
  );
}

// --- recurring expenses ------------------------------------------------------

const RECURRING = '/admin/finance/recurring';
/** A person's own, for whoever was given that access. */
export const MY_RECURRING = '/finance/my-recurring';

/** Whether the signed-in user may register recurring expenses from their panel. */
export function useMyRecurringAccess() {
  return useSwrHelper(useSWR<{ granted: boolean }>(`${MY_RECURRING}/access`, fetcher));
}

export function useMyRecurringExpenses(filters?: { page?: number; limit?: number; text?: string }) {
  return useSwrHelper(
    useSWR<{ items: RecurringExpense[]; meta: PaginationMeta }>(
      withQuery(MY_RECURRING, filters as Record<string, never>),
      fetcher
    )
  );
}

export function useRecurringExpenses(filters?: RecurringFilterDto) {
  return useSwrHelper(
    useSWR<{ items: RecurringExpense[]; meta: PaginationMeta }>(
      withQuery('/admin/finance/recurring', filters as Record<string, never>),
      fetcher
    )
  );
}

/** How many recurring expenses are waiting to be paid. Off unless `enabled`. */
export function useRecurringDueCount(enabled = true) {
  return useSwrHelper(
    useSWR<{ count: number }>(enabled ? DUE_COUNT_KEY : null, fetcher, {
      refreshInterval: 5 * 60_000,
    })
  );
}

export function useRecurringExpense(id: number | null) {
  return useSwrHelper(useSWR<RecurringExpense>(id ? `/admin/finance/recurring/${id}` : null, fetcher));
}

export function useRecurringPayments(id: number | null) {
  return useSwrHelper(
    useSWR<RecurringPayment[]>(id ? `/admin/finance/recurring/${id}/requests` : null, fetcher)
  );
}

export function useCreateRecurring(base = RECURRING) {
  return useSwrMutationHelper(useSWRMutation(base, postFetcher<CreateRecurringDto, RecurringExpense>));
}

export function useUpdateRecurring(base = RECURRING) {
  return useSwrMutationHelper(
    useSWRMutation(
      base,
      (_key: string, { arg }: { arg: { id: number; data: Partial<CreateRecurringDto> } }) =>
        patchFetcher<Partial<CreateRecurringDto>, RecurringExpense>(`${base}/${arg.id}`, {
          arg: arg.data,
        })
    )
  );
}

export function useCreateRecurringRequest() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/recurring/request',
      (_key: string, { arg }: { arg: { id: number; coversCycle: boolean } }) =>
        postFetcher<{ coversCycle: boolean }, { id: number }>(`/admin/finance/recurring/${arg.id}/request`, {
          arg: { coversCycle: arg.coversCycle },
        })
    )
  );
}

export function useDeleteRecurring(base = RECURRING) {
  return useSwrMutationHelper(
    useSWRMutation(base, (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ success: boolean; deactivated: boolean }>(`${base}/${arg}`)
    )
  );
}
