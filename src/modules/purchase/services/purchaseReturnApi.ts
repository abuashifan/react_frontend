import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type {
  PurchaseReturn,
  RawPurchaseReturn,
  PurchaseReturnListParams,
  UpdatePurchaseReturnPayload,
  RefundPurchaseReturnPayload,
} from '../types/purchaseReturn.types'

export const purchaseReturnApi = {
  list: (params: PurchaseReturnListParams) =>
    http.get<unknown, PaginatedResponse<RawPurchaseReturn>>('/purchase/returns', { params }),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/purchase/returns/adjacent', { params: { id } }),

  get: (id: number) =>
    http.get<unknown, ApiResponse<RawPurchaseReturn>>(`/purchase/returns/${id}`),

  /** Retur dibuat dari dokumen sumbernya; tidak ada pembuatan manual. */
  createFromBill: (billId: number) =>
    http.post<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/from-bill/${billId}`),

  createFromGoodsReceipt: (goodsReceiptId: number) =>
    http.post<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/from-goods-receipt/${goodsReceiptId}`),

  /** Catat uang yang diterima kembali dari pemasok atas retur dari tagihan yang sudah dibayar. */
  refund: (id: number, payload: RefundPurchaseReturnPayload) =>
    http.post<unknown, ApiResponse<RawPurchaseReturn>>(`/purchase/returns/${id}/refunds`, payload),

  voidRefund: (id: number, refundId: number, reason: string) =>
    http.patch<unknown, ApiResponse<RawPurchaseReturn>>(`/purchase/returns/${id}/refunds/${refundId}/void`, { reason }),

  approve: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/${id}/approve`),

  post: (id: number) =>
    http.patch<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/${id}/post`),

  /** Edit draft / (mode open) yang sudah diposting -- backend memposting ulang. */
  update: (id: number, payload: UpdatePurchaseReturnPayload) =>
    http.patch<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/${id}`, payload),

  void: (id: number, reason: string) =>
    http.patch<unknown, ApiResponse<PurchaseReturn>>(`/purchase/returns/${id}/void`, { reason }),

  /** Hapus dokumen (mode lock/open). Tanpa efek dihapus permanen; yang sudah berefek di-void lalu disembunyikan. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/purchase/returns/${id}`, { data: reason ? { reason } : {} }),
}
