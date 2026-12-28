import { http } from '@/services/http'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type {
  VendorDeposit,
  RawVendorDeposit,
  VendorDepositListParams,
  CreateVendorDepositPayload,
  VendorDepositAvailableParams,
  VendorDepositAvailableSummary,
} from '../types/vendorDeposit.types'

export const vendorDepositApi = {
  list: (params: VendorDepositListParams) =>
    http.get<unknown, PaginatedResponse<RawVendorDeposit>>('/purchase/vendor-deposits', { params }),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/purchase/vendor-deposits/adjacent', { params: { id } }),

  get: (id: number) =>
    http.get<unknown, ApiResponse<RawVendorDeposit>>(`/purchase/vendor-deposits/${id}`),

  create: (payload: CreateVendorDepositPayload) =>
    http.post<unknown, ApiResponse<VendorDeposit>>('/purchase/vendor-deposits', payload),

  post: (id: number) =>
    http.patch<unknown, ApiResponse<VendorDeposit>>(`/purchase/vendor-deposits/${id}/post`),

  void: (id: number, reason: string) =>
    http.patch<unknown, ApiResponse<VendorDeposit>>(`/purchase/vendor-deposits/${id}/void`, { reason }),

  /** Edit (mode lock/open): isian lengkap seperti buat baru; yang sudah posted diposting ulang. */
  update: (id: number, payload: CreateVendorDepositPayload) =>
    http.patch<unknown, ApiResponse<VendorDeposit>>(`/purchase/vendor-deposits/${id}`, payload),

  /** Hapus dokumen (mode lock/open). Tanpa efek dihapus permanen; yang sudah berefek di-void lalu disembunyikan. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/purchase/vendor-deposits/${id}`, { data: reason ? { reason } : {} }),

  refund: (id: number) =>
    http.patch<unknown, ApiResponse<VendorDeposit>>(`/purchase/vendor-deposits/${id}/refund`),

  allocateToBill: (id: number, billId: number, payload: { amount: number; allocation_date?: string }) =>
    http.post<unknown, ApiResponse<VendorDeposit>>(`/purchase/vendor-deposits/${id}/allocate-to-bill/${billId}`, payload),

  available: (params: VendorDepositAvailableParams) =>
    http.get<unknown, ApiResponse<VendorDepositAvailableSummary>>('/purchase/vendor-deposits/available', { params }),
}
