import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { SelectOption, AdjacentRecords } from '@/types/common.types'
import type {
  SalesQuotation,
  SalesQuotationListParams,
  CreateQuotationPayload,
  UpdateQuotationPayload,
} from '../types/quotation.types'
import { mapSalesPage, mapSalesResponse, toSalesPayload } from './salesDocumentAdapter'

export const quotationApi = {
  list: (params: SalesQuotationListParams) =>
    http.get<unknown, PaginatedResponse<SalesQuotation>>('/sales/quotations', { params }).then(mapSalesPage),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/sales/quotations/adjacent', { params: { id } }),

  get: (id: number) =>
    http.get<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}`).then(mapSalesResponse),

  create: (payload: CreateQuotationPayload) =>
    http.post<unknown, ApiResponse<SalesQuotation>>('/sales/quotations', toSalesPayload(payload, 'quotation_date')),

  update: (id: number, payload: UpdateQuotationPayload) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}`, toSalesPayload(payload, 'quotation_date')),

  send: (id: number) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}/send`),

  approve: (id: number) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}/approve`),

  accept: (id: number) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}/accept`),

  reject: (id: number) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}/reject`),

  cancel: (id: number) =>
    http.patch<unknown, ApiResponse<SalesQuotation>>(`/sales/quotations/${id}/cancel`),

  /** Hapus permanen (mode lock/open); dokumen turunan yang masih berlaku menghalangi. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/sales/quotations/${id}`, { data: reason ? { reason } : {} }),

  search: async (query: string): Promise<SelectOption<number>[]> => {
    const res = await http.get<unknown, PaginatedResponse<SalesQuotation>>('/sales/quotations', {
      params: { search: query, per_page: 10, status: 'approved' },
    })
    return res.data.map((q) => ({ value: q.id, label: q.number, sublabel: q.customer?.name }))
  },
}
