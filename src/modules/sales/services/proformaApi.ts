import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type {
  ProformaInvoice,
  ProformaListParams,
  CreateProformaPayload,
  UpdateProformaPayload,
} from '../types/proforma.types'
import { mapSalesPage, mapSalesResponse, toSalesPayload } from './salesDocumentAdapter'

export const proformaApi = {
  list: (params: ProformaListParams) =>
    http.get<unknown, PaginatedResponse<ProformaInvoice>>('/sales/proformas', { params }).then(mapSalesPage),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/sales/proformas/adjacent', { params: { id } }),

  get: (id: number) =>
    http.get<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/${id}`).then(mapSalesResponse),

  create: (payload: CreateProformaPayload) =>
    http.post<unknown, ApiResponse<ProformaInvoice>>('/sales/proformas', toSalesPayload(payload, 'proforma_date')),

  createFromSalesOrder: (salesOrderId: number) =>
    http.post<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/from-sales-order/${salesOrderId}`),

  update: (id: number, payload: UpdateProformaPayload) =>
    http.patch<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/${id}`, toSalesPayload(payload, 'proforma_date')),

  issue: (id: number) =>
    http.patch<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/${id}/issue`),

  accept: (id: number) =>
    http.patch<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/${id}/accept`),

  cancel: (id: number) =>
    http.patch<unknown, ApiResponse<ProformaInvoice>>(`/sales/proformas/${id}/cancel`),

  /** Hapus permanen (mode lock/open); dokumen turunan yang masih berlaku menghalangi. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/sales/proformas/${id}`, { data: reason ? { reason } : {} }),
}
