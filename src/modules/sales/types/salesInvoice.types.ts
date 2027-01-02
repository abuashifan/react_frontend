import type { JournalOrigin } from '@/modules/accounting/types/controlAccount.types'
import type { IncludedTax } from '@/types/tax.types'
export type SalesInvoiceStatus = 'draft' | 'approved' | 'posted' | 'partially_paid' | 'paid' | 'returned' | 'void'

export interface SalesInvoiceLine {
  id: number
  product_id: number | null
  product?: { id: number; code: string; name: string; tax_id?: number | null } | null
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_percent: number
  /** PPN yang sudah ada di dalam harga baris (LPG 3 kg); null bila tidak ada. */
  included_tax?: IncludedTax | null
  tax_id?: number | null
  subtotal: number
  tax_amount: number
  returned_quantity: number
}

export interface SalesInvoice extends JournalOrigin {
  id: number
  number: string
  date: string
  due_date?: string | null
  customer_id: number
  customer?: { id: number; code: string; name: string }
  payment_term_id?: number | null
  payment_term?: { id: number; name: string; days: number } | null
  sales_order_id?: number | null
  sales_order_number?: string | null
  delivery_order_id?: number | null
  delivery_order_number?: string | null
  proforma_id?: number | null
  proforma_number?: string | null
  status: SalesInvoiceStatus
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  /** Alasan tanpa PPN; server mengosongkannya bila fakturnya kena PPN. */
  untaxed_reason?: string | null
  subtotal: number
  discount_amount: number
  tax_amount: number
  /** Bagian PPN yang sudah termasuk di dalam subtotal. */
  included_tax_amount?: number
  grand_total: number
  paid_amount: number
  settlement_discount_amount?: number
  /** PPh yang dipotong pelanggan saat membayar. */
  withheld_amount?: number
  /** Nilai tanpa PPN; hanya di daftar faktur terbuka. */
  tax_base?: number
  returned_amount: number
  balance_due: number
  lines: SalesInvoiceLine[]
  created_at: string
  updated_at: string
}

export interface SalesInvoiceListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  customer_id?: number
  date_from?: string
  date_to?: string
  amount_min?: number
  amount_max?: number
}

export interface SalesInvoiceLinePayload {
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  discount_percent?: number
  tax_percent?: number
  tax_id?: number | null
}

export interface CreateSalesInvoicePayload {
  /** Kosong = nomor otomatis; diisi = nomor kustom (harus unik). */
  invoice_number?: string | null
  customer_id: number
  date: string
  due_date?: string | null
  payment_term_id?: number | null
  sales_order_id?: number | null
  delivery_order_id?: number | null
  proforma_id?: number | null
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  /** Dikirim setelah pengguna memastikan nomor bukti yang sama memang benar. */
  confirm_duplicate_reference?: boolean
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  /** Alasan tanpa PPN; server mengosongkannya bila fakturnya kena PPN. */
  untaxed_reason?: string | null
  lines: SalesInvoiceLinePayload[]
}

export type UpdateSalesInvoicePayload = Partial<CreateSalesInvoicePayload>
