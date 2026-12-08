import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type {
  PurchaseOrder,
  RawPurchaseOrder,
  PurchaseOrderListParams,
  CreatePurchaseOrderPayload,
  UpdatePurchaseOrderPayload,
} from '../types/purchaseOrder.types'

export const purchaseOrderApi = {
  list: (params: PurchaseOrderListParams) =>
    http.get<unknown, PaginatedResponse<RawPurchaseOrder>>('/purchase/orders', { params }),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/purchase/orders/adjacent', { params: { id } }),

  get: (id: number) =>
    http.get<unknown, ApiResponse<RawPurchaseOrder>>(`/purchase/orders/${id}`),

  create: (payload: CreatePurchaseOrderPayload) =>
    http.post<unknown, ApiResponse<PurchaseOrder>>('/purchase/orders', payload),

  /** Backend mewajibkan `vendor_id` karena Permintaan Pembelian tidak punya vendor. */
  createFromRequest: (purchaseRequestId: number, payload: { vendor_id: number | null }) =>
    http.post<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/from-request/${purchaseRequestId}`, payload),

  update: (id: number, payload: UpdatePurchaseOrderPayload) =>
    http.patch<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/${id}`, payload),

  approve: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/${id}/approve`),

  confirm: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/${id}/confirm`),

  cancel: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/${id}/cancel`),

  /** Hapus permanen (mode lock/open); dokumen turunan yang masih berlaku menghalangi. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/purchase/orders/${id}`, { data: reason ? { reason } : {} }),

  close: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseOrder>>(`/purchase/orders/${id}/close`),
}
