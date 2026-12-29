/** Satu tarif dan tanggal mulai berlakunya. */
export interface TaxRate {
  id: number
  rate: number
  effective_from: string
}

/** Pajak (PPN) dengan riwayat tarif, terbaru lebih dulu. */
export interface Tax {
  id: number
  name: string
  is_default: boolean
  is_active: boolean
  rates: TaxRate[]
}

export interface TaxSettings {
  /** Perusahaan PKP: dokumen penjualan baru otomatis ditandai kena PPN. */
  is_taxable_company: boolean
  taxes: Tax[]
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
  is_default?: boolean
  is_active?: boolean
}
