import { http } from '@/services/http'
import { accountRef } from '@/lib/accountRef'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { AdjacentRecords } from '@/types/common.types'
import type {
  SalesReceipt,
  SalesReceiptListParams,
  CreateSalesReceiptPayload,
} from '../types/salesReceipt.types'
import type { SalesInvoice } from '../types/salesInvoice.types'

/** Form memakai `date`, backend memvalidasi `receipt_date`. */
function toReceiptPayload({ date, ...rest }: CreateSalesReceiptPayload) {
  return { ...rest, receipt_date: date }
}

export const salesReceiptApi = {
  list: (params: SalesReceiptListParams) =>
    http.get<unknown, PaginatedResponse<SalesReceipt>>('/sales/receipts', { params }),

  /** Tetangga record untuk navigasi Prev/Next di form — hanya id + label. */
  adjacent: (id?: number) =>
    http.get<unknown, ApiResponse<AdjacentRecords>>('/sales/receipts/adjacent', { params: { id } }),

  get: async (id: number) => {
    const response = await http.get<unknown, ApiResponse<SalesReceipt>>(`/sales/receipts/${id}`)
    const receipt = response.data
    return { ...response, data: {
      ...receipt,
      cash_bank_account: accountRef(receipt.cash_bank_account),
      amount: Number(receipt.amount),
      lines: receipt.lines.map((line) => {
        const invoice = line.sales_invoice
        return {
          ...line,
          amount: Number(line.amount),
          settlement_discount_amount: Number(line.settlement_discount_amount ?? 0),
          invoice: invoice ? {
            id: invoice.id,
            number: invoice.number ?? invoice.invoice_number ?? String(invoice.id),
            grand_total: Number(invoice.grand_total),
            balance_due: Number(invoice.balance_due),
            tax_base: Number((Number(invoice.grand_total) - Number(invoice.tax_total ?? 0)).toFixed(2)),
            withheld_amount: Number(invoice.withheld_amount ?? 0),
          } : line.invoice,
        }
      }),
    } }
  },

  /**
   * Backend mengirim invoice terbuka dengan kunci `invoice_id`; form membaca `id`.
   * Tanpa alias ini `sales_invoice_id` kosong dan penerimaan ditolak 422.
   */
  getCustomerContext: async (customerId: number) => {
    const res = await http.get<unknown, ApiResponse<{ open_invoices: SalesInvoice[] }>>('/sales/receipts/customer-context', {
      params: { customer_id: customerId },
    })
    // Backend memakai `invoice_id` dan `invoice_number`; form membaca `id` dan `number`.
    const open = (res.data?.open_invoices ?? []).map((inv) => {
      const raw = inv as unknown as { invoice_id?: number; invoice_number?: string }
      return {
        ...inv,
        id: inv.id ?? raw.invoice_id ?? 0,
        number: inv.number ?? raw.invoice_number ?? '',
        balance_due: Number(inv.balance_due),
        grand_total: inv.grand_total === undefined ? undefined : Number(inv.grand_total),
      }
    })
    return { ...res, data: { ...res.data, open_invoices: open } }
  },

  create: (payload: CreateSalesReceiptPayload) =>
    http.post<unknown, ApiResponse<SalesReceipt>>('/sales/receipts', toReceiptPayload(payload)),

  post: (id: number) =>
    http.patch<unknown, ApiResponse<SalesReceipt>>(`/sales/receipts/${id}/post`),

  void: (id: number, reason: string) =>
    http.patch<unknown, ApiResponse<SalesReceipt>>(`/sales/receipts/${id}/void`, { reason }),

  /** Edit (mode lock/open): isian lengkap seperti buat baru; yang sudah posted diposting ulang. */
  update: (id: number, payload: CreateSalesReceiptPayload) =>
    http.patch<unknown, ApiResponse<SalesReceipt>>(`/sales/receipts/${id}`, toReceiptPayload(payload)),

  /** Hapus dokumen (mode lock/open). Draft dihapus permanen; yang sudah berefek di-void lalu disembunyikan. */
  remove: (id: number, reason?: string) =>
    http.delete<unknown, ApiResponse<null>>(`/sales/receipts/${id}`, { data: reason ? { reason } : {} }),
}
