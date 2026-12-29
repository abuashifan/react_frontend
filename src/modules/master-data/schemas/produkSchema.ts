import { z } from 'zod'

export const produkSchema = z.object({
  product_code: z.string().optional(),
  product_name: z.string().min(1, 'Nama produk wajib diisi'),
  product_type: z.enum(['goods', 'service', 'non_inventory']),
  product_category_id: z.number().nullable().optional(),
  unit_id: z.number().nullable().optional(),
  is_stock_item: z.boolean(),
  description: z.string().optional(),
  purchase_price: z.number().min(0, 'Harga tidak boleh negatif').optional(),
  selling_price: z.number().min(0, 'Harga tidak boleh negatif').optional(),
  sales_account_id: z.number().nullable().optional(),
  sales_discount_account_id: z.number().nullable().optional(),
  sales_return_account_id: z.number().nullable().optional(),
  purchase_return_account_id: z.number().nullable().optional(),
  inventory_account_id: z.number().nullable().optional(),
  inventory_interim_account_id: z.number().nullable().optional(),
  cogs_account_id: z.number().nullable().optional(),
  tax_id: z.number().nullable().optional(),
  reference_prices: z.array(z.object({
    price: z.number().min(0, 'Harga tidak boleh negatif'),
    effective_from: z.string().min(1, 'Tanggal wajib diisi'),
  })).optional(),
})

export type ProdukFormValues = z.infer<typeof produkSchema>
