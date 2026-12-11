export type PurchaseReturnStatus = 'draft' | 'approved' | 'posted' | 'void'

export interface PurchaseReturnLine {
  id: number
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  unit_price: number
  subtotal: number
  /** Per jumlah yang diretur, dihitung backend dari baris tagihan. */
  discount_amount: number
  tax_amount: number
  vendor_bill_line_id?: number | null
  goods_receipt_line_id?: number | null
}

export interface PurchaseReturnRefund {
  id: number
  refund_date: string
  amount: number | string
  status: 'posted' | 'void'
  notes?: string | null
  void_reason?: string | null
  cash_bank_account?: { account_code?: string; account_name?: string } | null
}

export interface RefundPurchaseReturnPayload {
  refund_date: string
  amount: number
  cash_bank_account_id: number
  notes?: string | null
}

export interface PurchaseReturn {
  id: number
  number: string
  date: string
  vendor_id: number
  vendor?: { id: number; code: string; name: string }
  notes?: string | null
  status: PurchaseReturnStatus
  total: number
  /** Uang yang masih harus diterima kembali dari pemasok (kelebihan bayar akibat retur); dihitung backend. */
  refundable_amount: number
  refunded_amount: number
  refunds: PurchaseReturnRefund[]
  lines: PurchaseReturnLine[]
  vendor_bill_id?: number | null
  vendor_bill_number?: string | null
  goods_receipt_id?: number | null
  goods_receipt_number?: string | null
  created_at: string
  updated_at: string
}

export interface RawPurchaseReturnLine {
  id: number
  vendor_bill_line_id?: number | null
  goods_receipt_line_id?: number | null
  product_id: number | null
  product?: { id: number; product_code: string; product_name: string } | null
  description: string
  quantity: number | string
  unit_price: number | string
  subtotal?: number | string
  line_total?: number | string
  discount_amount?: number | string | null
  tax_amount?: number | string | null
}

export interface RawPurchaseReturn {
  id: number
  return_number: string
  return_date: string
  vendor_id: number
  vendor?: { id: number; contact_code?: string; contact_number?: string; code?: string; name: string } | null
  notes?: string | null
  status: PurchaseReturnStatus
  grand_total: number | string
  refundable_amount?: number | string
  refunded_amount?: number | string
  refunds?: PurchaseReturnRefund[]
  lines: RawPurchaseReturnLine[]
  vendor_bill_id?: number | null
  vendor_bill?: { id: number; bill_number: string } | null
  vendor_bill_number?: string | null
  goods_receipt_id?: number | null
  goods_receipt?: { id: number; receipt_number: string } | null
  goods_receipt_number?: string | null
  created_at: string
  updated_at: string
}

export interface PurchaseReturnListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  vendor_id?: number
  date_from?: string
  date_to?: string
}

/**
 * Retur selalu berasal dari dokumen sumber, jadi yang dikirim hanya baris sumber dan jumlahnya.
 * Harga, diskon, dan pajak diambil backend dari tagihan.
 */
export interface PurchaseReturnLinePayload {
  vendor_bill_line_id?: number | null
  goods_receipt_line_id?: number | null
  quantity: number
}

export interface UpdatePurchaseReturnPayload {
  return_date?: string
  notes?: string | null
  lines?: PurchaseReturnLinePayload[]
}
