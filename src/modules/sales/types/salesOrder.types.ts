import type { IncludedTax } from '@/types/tax.types'
export type SalesOrderStatus = 'draft' | 'approved' | 'confirmed' | 'cancelled' | 'closed'

export interface SalesOrderLine {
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
  delivered_quantity: number
  invoiced_quantity: number
  returned_quantity: number
}

export interface SalesOrder {
  id: number
  /** UI canonical document number, dipetakan dari `order_number` di service adapter. */
  number: string
  /** Field asli backend; primary number Sales Order. */
  order_number?: string
  date: string
  customer_id: number
  customer?: { id: number; code: string; name: string }
  payment_term_id?: number | null
  payment_term?: { id: number; name: string; days: number } | null
  delivery_address?: string | null
  status: SalesOrderStatus
  /** Dari backend: boleh diedit (draft, disetujui, atau dikonfirmasi tanpa dokumen turunan). */
  is_editable?: boolean
  /** Dari backend: masih ada barang yang belum dikirim dan belum difaktur langsung. */
  can_deliver?: boolean
  /** Dari backend: belum punya pengiriman, jadi boleh difaktur langsung dari pesanan. */
  can_invoice_directly?: boolean
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  subtotal: number
  discount_amount: number
  tax_amount: number
  /** Bagian PPN yang sudah termasuk di dalam subtotal. */
  included_tax_amount?: number
  grand_total: number
  lines: SalesOrderLine[]
  quotation_id?: number | null
  quotation_number?: string | null
  created_at: string
  updated_at: string
}

export interface SalesOrderListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  customer_id?: number
  date_from?: string
  date_to?: string
}

export interface SalesOrderLinePayload {
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  discount_percent?: number
  tax_percent?: number
  tax_id?: number | null
}

export interface CreateSalesOrderPayload {
  customer_id: number
  date: string
  payment_term_id?: number | null
  delivery_address?: string | null
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  lines: SalesOrderLinePayload[]
}

export type UpdateSalesOrderPayload = Partial<CreateSalesOrderPayload>
