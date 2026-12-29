import { http } from '@/services/http'
import { accountRef } from '@/lib/accountRef'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type { DepositRefundPayload } from '@/types/deposit.types'
import type {
  CustomerDeposit,
  CustomerDepositListParams,
  CreateCustomerDepositPayload,
  AllocateDepositPayload,
  AvailableCustomerDeposits,
} from '../types/customerDeposit.types'

/**
 * Form memakai `date`, backend memvalidasi `deposit_date` (tanpa ini simpan selalu ditolak
 * "The deposit date field is required"). Uang Muka Pemasok memetakannya di adapternya sendiri.
 */
function toPayload({ date, ...rest }: CreateCustomerDepositPayload) {
  return { ...rest, deposit_date: date }
}

export const customerDepositApi = {
  list: (params: CustomerDepositListParams) =>
    http.get<unknown, PaginatedResponse<CustomerDeposit>>('/sales/customer-deposits', { params }),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/sales/customer-deposits/adjacent', { params: { id } }),

  get: async (id: number) => {
    const response = await http.get<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}`)
    return { ...response, data: { ...response.data, cash_bank_account: accountRef(response.data.cash_bank_account) } }
  },

  /**
   * Uang muka pelanggan yang masih bersisa. Dengan `salesInvoiceId`, uang muka dari pesanan
   * yang sama dengan faktur itu diurutkan lebih dulu.
   */
  listAvailable: (customerId: number, salesInvoiceId?: number) =>
    http.get<unknown, ApiResponse<AvailableCustomerDeposits>>('/sales/customer-deposits/available', {
      params: { customer_id: customerId, sales_invoice_id: salesInvoiceId },
    }),

  create: (payload: CreateCustomerDepositPayload) =>
    http.post<unknown, ApiResponse<CustomerDeposit>>('/sales/customer-deposits', toPayload(payload)),

  post: (id: number) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}/post`),

  void: (id: number, reason: string) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}/void`, { reason }),

  /** Edit (mode lock/open): isian lengkap seperti buat baru; yang sudah posted diposting ulang. */
  update: (id: number, payload: CreateCustomerDepositPayload) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}`, toPayload(payload)),

  /** Hapus dokumen (mode lock/open). Tanpa efek dihapus permanen; yang sudah berefek di-void lalu disembunyikan. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/sales/customer-deposits/${id}`, { data: reason ? { reason } : {} }),

  /** Kembalikan sisa uang muka; jurnalnya bertanggal `refund_date`. */
  refund: (id: number, payload: DepositRefundPayload) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}/refund`, payload),

  voidRefund: (id: number, refundId: number, reason: string) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}/refunds/${refundId}/void`, { reason }),

  /** Batalkan satu pemakaian uang muka tanpa membatalkan uang mukanya. */
  voidAllocation: (id: number, allocationId: number, reason: string) =>
    http.patch<unknown, ApiResponse<CustomerDeposit>>(`/sales/customer-deposits/${id}/allocations/${allocationId}/void`, { reason }),

  allocateToInvoice: (depositId: number, invoiceId: number, payload: AllocateDepositPayload) =>
    http.post<unknown, ApiResponse<CustomerDeposit>>(
      `/sales/customer-deposits/${depositId}/allocate-to-invoice/${invoiceId}`,
      payload,
    ),
}
