import type { ReferencePrice } from '@/types/tax.types'

export type ProductType = 'goods' | 'service' | 'non_inventory'

export interface Produk {
  id: number
  product_code: string | null
  product_name: string
  product_type: ProductType
  product_category_id: number | null
  category?: { id: number; name: string }
  unit_id: number | null
  unit?: { id: number; name: string; code: string }
  is_stock_item: boolean
  purchase_price: number
  selling_price: number
  is_active: boolean
  description: string | null
  sales_account_id: number | null
  sales_account?: { id: number; account_code: string; account_name: string }
  sales_discount_account_id: number | null
  sales_discount_account?: { id: number; account_code: string; account_name: string }
  sales_return_account_id: number | null
  sales_return_account?: { id: number; account_code: string; account_name: string }
  purchase_return_account_id: number | null
  purchase_return_account?: { id: number; account_code: string; account_name: string }
  inventory_account_id: number | null
  inventory_account?: { id: number; account_code: string; account_name: string }
  inventory_interim_account_id: number | null
  inventory_interim_account?: { id: number; account_code: string; account_name: string }
  cogs_account_id: number | null
  cogs_account?: { id: number; account_code: string; account_name: string }
  /** PPN khusus produk; null = mengikuti pilihan di dokumen. */
  tax_id: number | null
  /** Hanya ada di detail produk, terbaru lebih dulu. */
  reference_prices?: ReferencePrice[]
  created_at: string
  updated_at: string
}

export interface ProdukListParams {
  page: number
  per_page: 25 | 50 | 100
  search?: string
  product_category_id?: number
  is_active?: boolean
  /** Hanya barang yang stoknya dilacak (true) atau hanya yang bukan (false). */
  is_stock_item?: boolean
}

export interface CreateProdukPayload {
  product_code?: string | null
  product_name: string
  product_type?: ProductType
  product_category_id?: number | null
  unit_id?: number | null
  is_stock_item?: boolean
  is_active?: boolean
  description?: string
  purchase_price?: number
  selling_price?: number
  sales_account_id?: number | null
  sales_discount_account_id?: number | null
  sales_return_account_id?: number | null
  purchase_return_account_id?: number | null
  inventory_account_id?: number | null
  inventory_interim_account_id?: number | null
  cogs_account_id?: number | null
  tax_id?: number | null
  reference_prices?: ReferencePrice[]
}

export type UpdateProdukPayload = Partial<CreateProdukPayload>
