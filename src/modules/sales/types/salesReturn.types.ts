export type SalesReturnStatus = 'draft' | 'approved' | 'posted' | 'void'

export interface SalesReturnLine {
  id: number
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  unit_price: number
  subtotal: number
  /** Nilai baris (sudah termasuk diskon dan pajak) untuk jumlah yang diretur, dihitung backend dari baris faktur. */
  line_total?: number | string | null
  discount_amount?: number | string | null
  tax_amount?: number | string | null
  sales_invoice_line_id?: number | null
  delivery_order_line_id?: number | null
}

export interface SalesReturnRefund {
  id: number
  refund_date: string
  amount: number | string
  status: 'posted' | 'void'
  notes?: string | null
  void_reason?: string | null
  cash_bank_account?: { account_code?: string; account_name?: string } | null
}

export interface RefundSalesReturnPayload {
  refund_date: string
  amount: number
  cash_bank_account_id: number
  notes?: string | null
}

export interface SalesReturn {
  id: number
  number: string
  date: string
  customer_id: number
  customer?: { id: number; code: string; name: string }
  sales_invoice_id?: number | null
  sales_invoice_number?: string | null
  delivery_order_id?: number | null
  delivery_order_number?: string | null
  status: SalesReturnStatus
  notes?: string | null
  subtotal: number
  tax_amount: number
  grand_total: number
  /** Uang yang masih harus dikembalikan ke pelanggan (kelebihan bayar akibat retur); dihitung backend. */
  refundable_amount?: number | string
  refunded_amount?: number | string
  refunds?: SalesReturnRefund[]
  lines: SalesReturnLine[]
  created_at: string
  updated_at: string
}

export interface SalesReturnListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  customer_id?: number
  date_from?: string
  date_to?: string
}

/**
 * Retur selalu berasal dari dokumen sumber, jadi yang dikirim hanya baris sumber dan jumlahnya.
 * Harga, diskon, dan pajak diambil backend dari faktur.
 */
export interface SalesReturnLinePayload {
  sales_invoice_line_id?: number | null
  delivery_order_line_id?: number | null
  quantity: number
}

export interface UpdateSalesReturnPayload {
  date?: string
  notes?: string | null
  lines?: SalesReturnLinePayload[]
}
