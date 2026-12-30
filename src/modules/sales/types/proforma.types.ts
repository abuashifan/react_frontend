import type { IncludedTax } from '@/types/tax.types'
export type ProformaStatus = 'draft' | 'issued' | 'accepted' | 'cancelled' | 'converted'

export interface ProformaLine {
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
}

export interface ProformaInvoice {
  id: number
  number: string
  date: string
  customer_id: number
  customer?: { id: number; code: string; name: string }
  sales_order_id?: number | null
  sales_order_number?: string | null
  status: ProformaStatus
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  subtotal: number
  discount_amount: number
  tax_amount: number
  /** Bagian PPN yang sudah termasuk di dalam subtotal. */
  included_tax_amount?: number
  grand_total: number
  lines: ProformaLine[]
  created_at: string
  updated_at: string
}

export interface ProformaListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  customer_id?: number
  date_from?: string
  date_to?: string
}

export interface ProformaLinePayload {
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  discount_percent?: number
  tax_percent?: number
  tax_id?: number | null
}

export interface CreateProformaPayload {
  customer_id: number
  date: string
  sales_order_id?: number | null
  notes?: string | null
  is_taxable?: boolean
  tax_included?: boolean
  lines: ProformaLinePayload[]
}

export type UpdateProformaPayload = Partial<CreateProformaPayload>
