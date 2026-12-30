/** Satu tarif dan tanggal mulai berlakunya. */
export interface TaxRate {
  id: number
  rate: number
  effective_from: string
}

/**
 * `percent` = persen dari harga, ditambahkan di atas harga. `margin_included` = tarif/(100+tarif) dari selisih
 * harga jual di atas harga acuan, sudah termasuk di dalam harga (LPG 3 kg).
 */
export type TaxMethod = 'percent' | 'margin_included'

/** Harga acuan produk dan tanggal mulai berlakunya, mis. HJE LPG 3 kg. */
export interface ReferencePrice {
  price: number
  effective_from: string
}

/** Produk yang punya PPN sendiri; harga acuan terbaru lebih dulu. */
export interface ProductTax {
  id: number
  tax_id: number
  reference_prices: ReferencePrice[]
}

/** PPN yang sudah termasuk di dalam harga satu baris dokumen. */
export interface IncludedTax {
  amount: number
  /** DPP: harga sebelum PPN, atau selisih harga jual di atas harga acuan (LPG 3 kg). */
  base: number
}

/** Pajak (PPN) dengan riwayat tarif, terbaru lebih dulu. */
export interface Tax {
  id: number
  name: string
  method: TaxMethod
  is_default: boolean
  is_active: boolean
  rates: TaxRate[]
}

export interface TaxSettings {
  /** Perusahaan PKP: dokumen penjualan baru otomatis ditandai kena PPN. */
  is_taxable_company: boolean
  taxes: Tax[]
  products: ProductTax[]
}

export interface TaxRatePayload {
  rate: number
  effective_from: string
}

export interface CreateTaxPayload extends TaxRatePayload {
  name: string
}

export interface UpdateTaxPayload {
  name?: string
  is_active?: boolean
}
