import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { ApLedgerParams } from '../types/ap.types'
import { adaptApiResponse, adaptApAgingResponse, adaptApReconciliationSummary, adaptApVendorSummaryResponse, adaptLedgerResult, adaptVendorBillHistory } from './apAdapters'

export const apApi = {
  vendorSummary: () =>
    http.get<unknown, ApiResponse<unknown>>('/purchase/ap/vendor-summary').then((response) => adaptApiResponse(response, adaptApVendorSummaryResponse)),

  vendorLedger: (vendorId: number, params?: ApLedgerParams) =>
    http
      .get<unknown, ApiResponse<unknown>>(`/purchase/ap/vendors/${vendorId}/ledger`, { params: { start_date: params?.date_from, end_date: params?.date_to } })
      .then((response) => adaptApiResponse(response, adaptLedgerResult)),

  vendorBillHistory: (vendorId: number, params?: ApLedgerParams) =>
    http
      .get<unknown, ApiResponse<unknown>>(`/purchase/ap/vendors/${vendorId}/bill-history`, { params: { start_date: params?.date_from, end_date: params?.date_to } })
      .then((response) => adaptApiResponse(response, adaptVendorBillHistory)),

  billLedger: (billId: number, params?: ApLedgerParams) =>
    http
      .get<unknown, ApiResponse<unknown>>(`/purchase/ap/bills/${billId}/ledger`, { params: { start_date: params?.date_from, end_date: params?.date_to } })
      .then((response) => adaptApiResponse(response, adaptLedgerResult)),

  openBills: (params?: { vendor_id?: number }) =>
    http.get<unknown, PaginatedResponse<{ id: number; number: string; balance_due: number }>>('/purchase/ap/open-bills', { params }),

  aging: () =>
    http
      .get<unknown, ApiResponse<unknown>>('/purchase/ap/aging')
      .then((response) => adaptApiResponse(response, adaptApAgingResponse)),

  reconciliation: () =>
    http
      .get<unknown, ApiResponse<unknown>>('/purchase/ap/reconciliation')
      .then((response) => adaptApiResponse(response, adaptApReconciliationSummary)),
}
