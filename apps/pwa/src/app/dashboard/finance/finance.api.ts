import { useSwrHelper, useSwrMutationHelper } from '@/libs/api/api.hook.use-swr-helper';
import { withQuery } from '@/libs/api/api.util.query';
import {
  deleteFetcher,
  fetcher,
  patchFetcher,
  postFetcher,
  putFetcher,
} from '@/libs/api/api.util.fetcher';
import useSWR from 'swr';
import useSWRMutation from 'swr/mutation';
import {
  ActivityEntry,
  ApprovalPreview,
  ApprovalRule,
  ApprovalRuleInput,
  CreatePayeeAccountDto,
  CreatePaymentSourceDto,
  CreateRecurringDto,
  CreateRequestDto,
  CreateVendorDto,
  Currency,
  ExpenseCategory,
  FinanceBadges,
  FinanceDashboard,
  GetRequestsResponse,
  MonthlyReport,
  NamedTotal,
  PaginationMeta,
  PayeeAccount,
  PaymentRequest,
  PaymentRequestDetail,
  PaymentSource,
  RecordPaymentDto,
  RecurringExpense,
  RecurringFilterDto,
  RequestAttachment,
  RequestFilterDto,
  TrendPoint,
  UpcomingCommitments,
  UpdateRequestDto,
  Vendor,
  VendorFilterDto,
} from './finance.types';

// --- requests ---------------------------------------------------------------

export function usePaymentRequests(filters?: RequestFilterDto) {
  return useSwrHelper(
    useSWR<GetRequestsResponse>(
      withQuery('/finance/requests', filters as Record<string, never>),
      fetcher
    )
  );
}

export function usePaymentRequest(id?: number) {
  return useSwrHelper(
    useSWR<PaymentRequestDetail>(id ? `/finance/requests/${id}` : null, fetcher)
  );
}

export function useRequestActivity(id?: number) {
  return useSwrHelper(
    useSWR<{ items: ActivityEntry[] }>(
      id ? `/finance/requests/${id}/activity` : null,
      fetcher
    )
  );
}

/**
 * Fetches the stored login for an online top-up. A mutation rather than a
 * query on purpose: it should fire when someone asks, not on page load.
 */
export function useRevealCredential() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/credential',
      (_key: string, { arg }: { arg: number }) =>
        fetcher<{ credential: string | null }>(
          `/finance/requests/${arg}/credential`
        )
    )
  );
}

export function useFinanceBadges() {
  return useSwrHelper(
    useSWR<FinanceBadges>('/finance/requests/meta/badges', fetcher)
  );
}

export function useCreateRequest() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests',
      postFetcher<CreateRequestDto, PaymentRequest>
    )
  );
}

export function useUpdateRequest(id: number) {
  return useSwrMutationHelper(
    useSWRMutation(
      `/finance/requests/${id}`,
      patchFetcher<UpdateRequestDto, PaymentRequest>
    )
  );
}

/**
 * The lifecycle transitions. Each takes the request id as its argument so a
 * single hook instance can act on any row in a list.
 */
function useRequestAction<TBody = Record<string, never>>(action: string) {
  return useSwrMutationHelper(
    useSWRMutation(
      `/finance/requests/${action}`,
      (_key: string, { arg }: { arg: { id: number; data?: TBody } }) =>
        postFetcher<TBody | Record<string, never>, PaymentRequest>(
          `/finance/requests/${arg.id}/${action}`,
          { arg: arg.data ?? {} }
        )
    )
  );
}

export const useSubmitRequest = () => useRequestAction('submit');
export const useApproveRequest = () => useRequestAction<{ comment?: string }>('approve');
export const useRejectRequest = () => useRequestAction<{ comment: string }>('reject');
export const useRequestInfo = () => useRequestAction<{ comment: string }>('request-info');
export const useCancelRequest = () => useRequestAction('cancel');
export const useRecordPayment = () => useRequestAction<RecordPaymentDto>('pay');
export const useFailPayment = () => useRequestAction<{ comment: string }>('fail');

/**
 * Which approvers an amount would need. Called from the form as the user types,
 * so they see the consequence before investing effort in the rest of it.
 */
export function useApprovalPreview() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/approval-preview',
      postFetcher<
        { amountMinor: number; currency: Currency; categoryId?: number },
        ApprovalPreview
      >
    )
  );
}

// --- attachments ------------------------------------------------------------

export function useCreateQuickRequest() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/quick',
      postFetcher<
        {
          title?: string;
          description?: string;
          amountMinor?: number;
          currency?: string;
          accountName?: string;
          accountNumber?: string;
          official?: boolean;
        },
        PaymentRequest
      >
    )
  );
}

export function useLinkCashTransaction() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/transactions',
      (_key: string, { arg }: { arg: { id: number; cashTransactionId: number; settles: boolean } }) =>
        postFetcher<{ cashTransactionId: number; settles: boolean }, PaymentRequest>(
          `/finance/requests/${arg.id}/transactions`,
          { arg: { cashTransactionId: arg.cashTransactionId, settles: arg.settles } }
        )
    )
  );
}

export function useUpdateQuickRequest() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/quick/update',
      (_key: string, { arg }: { arg: { id: number; data: Record<string, unknown> } }) =>
        patchFetcher<Record<string, unknown>, PaymentRequest>(`/finance/requests/${arg.id}/quick`, { arg: arg.data })
    )
  );
}

export function useRemoveQuickRequest() {
  return useSwrMutationHelper(
    useSWRMutation('/finance/requests/quick/remove', (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ success: boolean }>(`/finance/requests/${arg}/quick`)
    )
  );
}

export function useUploadQuickAttachment() {
  return useSwrMutationHelper(
    useSWRMutation('/finance/requests/quick/attachments', (_key: string, { arg }: { arg: { id: number; file: File } }) => {
      const formData = new FormData();
      formData.append('file', arg.file);
      return fetcher<RequestAttachment>(`/finance/requests/${arg.id}/attachments`, { method: 'POST', body: formData });
    })
  );
}

export function useUploadAttachment(requestId: number) {
  return useSwrMutationHelper(
    useSWRMutation(
      `/finance/requests/${requestId}/attachments`,
      (url: string, { arg }: { arg: { file: File; kind?: string } }) => {
        const formData = new FormData();
        formData.append('file', arg.file);
        if (arg.kind) formData.append('kind', arg.kind);

        // Not postFetcher: multipart must not carry a JSON content-type header.
        return fetcher<RequestAttachment>(url, {
          method: 'POST',
          body: formData,
        });
      }
    )
  );
}

export function useDeleteAttachment() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/finance/requests/attachments',
      (_key: string, { arg }: { arg: number }) =>
        deleteFetcher<{ success: boolean }>(`/finance/requests/attachments/${arg}`)
    )
  );
}

// --- reference data ---------------------------------------------------------

export function useExpenseCategories(activeOnly = true) {
  return useSwrHelper(
    useSWR<{ items: ExpenseCategory[] }>(
      withQuery('/finance/categories', { activeOnly }),
      fetcher
    )
  );
}

export function usePaymentSources(activeOnly = true) {
  return useSwrHelper(
    useSWR<{ items: PaymentSource[] }>(
      withQuery('/admin/finance/payment-sources', { activeOnly }),
      fetcher
    )
  );
}

export function useCreatePaymentSource() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/payment-sources',
      postFetcher<CreatePaymentSourceDto, PaymentSource>
    )
  );
}

export function useUpdatePaymentSource() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/payment-sources',
      (
        _key: string,
        { arg }: { arg: { id: number; data: Partial<CreatePaymentSourceDto> } }
      ) =>
        patchFetcher<Partial<CreatePaymentSourceDto>, PaymentSource>(
          `/admin/finance/payment-sources/${arg.id}`,
          { arg: arg.data }
        )
    )
  );
}

export function useDeletePaymentSource() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/payment-sources',
      (_key: string, { arg }: { arg: number }) =>
        deleteFetcher<{ success: boolean }>(`/admin/finance/payment-sources/${arg}`)
    )
  );
}

// --- vendors (phase 2) ------------------------------------------------------

export function useVendors(filters?: VendorFilterDto) {
  return useSwrHelper(
    useSWR<{ items: Vendor[]; meta: PaginationMeta }>(
      withQuery('/finance/vendors', filters as Record<string, never>),
      fetcher
    )
  );
}

export function useVendor(id?: number) {
  return useSwrHelper(
    useSWR<Vendor>(id ? `/finance/vendors/${id}` : null, fetcher)
  );
}

export function useCreateVendor() {
  return useSwrMutationHelper(
    useSWRMutation('/admin/finance/vendors', postFetcher<CreateVendorDto, Vendor>)
  );
}

export function useUpdateVendor() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/vendors',
      (_key: string, { arg }: { arg: { id: number; data: Partial<CreateVendorDto> } }) =>
        patchFetcher<Partial<CreateVendorDto>, Vendor>(
          `/admin/finance/vendors/${arg.id}`,
          { arg: arg.data }
        )
    )
  );
}

export function useDeleteVendor() {
  return useSwrMutationHelper(
    useSWRMutation('/admin/finance/vendors', (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ success: boolean; deactivated: boolean }>(
        `/admin/finance/vendors/${arg}`
      )
    )
  );
}

export function useAddPayeeAccount() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/vendors/accounts',
      (
        _key: string,
        { arg }: { arg: { vendorId: number; data: CreatePayeeAccountDto } }
      ) =>
        postFetcher<CreatePayeeAccountDto, PayeeAccount>(
          `/admin/finance/vendors/${arg.vendorId}/accounts`,
          { arg: arg.data }
        )
    )
  );
}

export function useDeletePayeeAccount() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/vendors/accounts',
      (_key: string, { arg }: { arg: number }) =>
        deleteFetcher<{ success: boolean }>(`/admin/finance/vendors/accounts/${arg}`)
    )
  );
}

// --- recurring expenses (phase 2) -------------------------------------------

export function useRecurringExpenses(filters?: RecurringFilterDto) {
  return useSwrHelper(
    useSWR<{ items: RecurringExpense[]; meta: PaginationMeta }>(
      withQuery('/admin/finance/recurring', filters as Record<string, never>),
      fetcher
    )
  );
}

export function useRecurringOptions() {
  return useSwrHelper(
    useSWR<{
      counterparties: { id: number; name: string }[];
      categories: { id: number; code: string; name: string; groupName: string }[];
    }>('/admin/finance/recurring/options', fetcher)
  );
}

export function useCreateRecurring() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/recurring',
      postFetcher<CreateRecurringDto, RecurringExpense>
    )
  );
}

export function useUpdateRecurring() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/recurring',
      (
        _key: string,
        { arg }: { arg: { id: number; data: Partial<CreateRecurringDto> } }
      ) =>
        patchFetcher<Partial<CreateRecurringDto>, RecurringExpense>(
          `/admin/finance/recurring/${arg.id}`,
          { arg: arg.data }
        )
    )
  );
}

export function useDeleteRecurring() {
  return useSwrMutationHelper(
    useSWRMutation('/admin/finance/recurring', (_key: string, { arg }: { arg: number }) =>
      deleteFetcher<{ success: boolean; deactivated: boolean }>(
        `/admin/finance/recurring/${arg}`
      )
    )
  );
}

// --- reporting (phase 3) ----------------------------------------------------

export function useFinanceDashboard(range?: { from?: string; to?: string }) {
  return useSwrHelper(
    useSWR<FinanceDashboard>(
      withQuery('/admin/finance/dashboard', range as Record<string, never>),
      fetcher
    )
  );
}

export function useSpendByCategory(range?: { from?: string; to?: string }) {
  return useSwrHelper(
    useSWR<{ items: NamedTotal[] }>(
      withQuery('/admin/finance/reports/by-category', range as Record<string, never>),
      fetcher
    )
  );
}

export function useSpendByVendor(range?: { from?: string; to?: string }) {
  return useSwrHelper(
    useSWR<{ items: NamedTotal[] }>(
      withQuery('/admin/finance/reports/by-vendor', range as Record<string, never>),
      fetcher
    )
  );
}

export function useSpendTrend(months = 12) {
  return useSwrHelper(
    useSWR<{ items: TrendPoint[] }>(
      withQuery('/admin/finance/reports/trend', { months }),
      fetcher
    )
  );
}

export function useUpcomingCommitments(days = 30) {
  return useSwrHelper(
    useSWR<UpcomingCommitments>(
      withQuery('/admin/finance/reports/upcoming', { days }),
      fetcher
    )
  );
}

export function useMonthlyReport(year?: number, month?: number) {
  return useSwrHelper(
    useSWR<MonthlyReport>(
      year && month
        ? withQuery('/admin/finance/reports/monthly', { year, month })
        : null,
      fetcher
    )
  );
}

export function useApprovalRules() {
  return useSwrHelper(
    useSWR<{ items: ApprovalRule[] }>('/admin/finance/approval-rules', fetcher)
  );
}

export function useReplaceApprovalRules() {
  return useSwrMutationHelper(
    useSWRMutation(
      '/admin/finance/approval-rules',
      putFetcher<{ rules: ApprovalRuleInput[] }, { items: ApprovalRule[] }>
    )
  );
}
