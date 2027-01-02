import type { IncludedTax } from '@/types/tax.types'

export type PurchaseOrderStatus = 'draft' | 'approved' | 'confirmed' | 'cancelled' | 'closed'

export interface PurchaseOrderLine {
  id: number
  product_id: number | null
  product?: { id: number; code: string; name: string; tax_id?: number | null } | null
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_percent: number
  included_tax?: IncludedTax | null
  tax_id: number | null
  subtotal: number
  received_quantity: number
  billed_quantity: number
  returned_quantity: number
}

export interface PurchaseOrder {
  id: number
  number: string
  date: string
  vendor_id: number
  vendor?: { id: number; code: string; name: string }
  payment_term_id?: number | null
  payment_term?: { id: number; name: string; days: number } | null
  expected_delivery_date?: string | null
  notes?: string | null
  is_taxable: boolean
  tax_included: boolean
  status: PurchaseOrderStatus
  /** Dari backend: boleh diedit (draft, disetujui, atau dikonfirmasi tanpa dokumen turunan). */
  is_editable?: boolean
  /** Dari backend: masih ada barang yang belum diterima dan belum difaktur langsung. */
  can_receive?: boolean
  /** Dari backend: belum punya penerimaan, jadi boleh ditagih langsung dari pesanan. */
  can_bill_directly?: boolean
  subtotal: number
  discount_amount: number
  tax_amount: number
  /** PPN yang sudah ada di dalam `subtotal`. */
  included_tax_amount: number
  grand_total: number
  lines: PurchaseOrderLine[]
  purchase_request_id?: number | null
  purchase_request_number?: string | null
  created_at: string
  updated_at: string
}

export interface RawPurchaseOrderLine {
  id: number
  product_id: number | null
  product?: { id: number; product_code: string; product_name: string; tax_id?: number | null } | null
  description: string
  quantity: number | string
  unit_price: number | string
  discount_type: 'percent' | 'fixed_amount' | null
  discount_value: number | string | null
  tax_rate: number | string | null
  tax_id: number | null
  subtotal_after_discount: number | string
  tax_amount: number | string
  non_creditable_tax_amount?: number | string | null
  line_total: number | string
  received_quantity: number | string
  billed_quantity: number | string
  returned_quantity: number | string
}

export interface RawPurchaseOrder {
  id: number
  order_number: string
  order_date: string
  vendor_id: number
  vendor?: { id: number; contact_code: string; name: string } | null
  payment_term_id?: number | null
  payment_term?: { id: number; name: string; days: number } | null
  expected_date?: string | null
  notes?: string | null
  is_taxable: boolean
  tax_included: boolean
  status: PurchaseOrderStatus
  /** Dari backend: boleh diedit (draft, disetujui, atau dikonfirmasi tanpa dokumen turunan). */
  is_editable?: boolean
  /** Dari backend: masih ada barang yang belum diterima dan belum difaktur langsung. */
  can_receive?: boolean
  /** Dari backend: belum punya penerimaan, jadi boleh ditagih langsung dari pesanan. */
  can_bill_directly?: boolean
  subtotal_after_discount: number | string
  line_discount_total: number | string
  header_discount_amount: number | string
  tax_total: number | string
  non_creditable_tax_total?: number | string | null
  grand_total: number | string
  lines: RawPurchaseOrderLine[]
  purchase_request_id?: number | null
  purchase_request?: { id: number; request_number: string } | null
  created_at: string
  updated_at: string
}

export interface PurchaseOrderListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  vendor_id?: number
  date_from?: string
  date_to?: string
}

export interface PurchaseOrderLinePayload {
  /** Baris lama, supaya tautannya ke dokumen asal tidak hilang. */
  id?: number
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  discount_type: 'percent'
  discount_value: number
  tax_rate: number
  tax_id: number | null
}

export interface CreatePurchaseOrderPayload {
  vendor_id: number
  order_date: string
  payment_term_id?: number | null
  expected_date?: string | null
  notes?: string | null
  is_taxable: boolean
  tax_included: boolean
  lines: PurchaseOrderLinePayload[]
}

export type UpdatePurchaseOrderPayload = Partial<CreatePurchaseOrderPayload>
