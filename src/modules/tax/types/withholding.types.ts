import type { TaxEntityType, IncomeTaxScheme } from './tax.types'
import type { TaxPayment } from './umkmTax.types'

export type WithholdingTaxType = 'pph_23' | 'pph_4_2'

export interface WithholdingOption {
  code: string
  tax_type: WithholdingTaxType
  name: string
  rate: number
  rate_without_tax_number: number
  source: string
}

export interface WithholdingOptions {
  /** Add-on Pajak aktif, jadi pemotongan boleh diisi. */
  active: boolean
  entity_type: TaxEntityType | null
  income_tax_scheme: IncomeTaxScheme | null
  company_has_tax_number: boolean
  contact: { id: number; name: string; has_tax_number: boolean; is_individual: boolean } | null
  options: WithholdingOption[]
}

/** Kolom pemotongan di baris Kas Keluar dan Penerimaan Penjualan. */
export interface WithholdingLine {
  withholding_code?: string | null
  /** null = mengikuti jumlah baris. */
  withholding_base?: number | null
  withholding_rate?: number | null
  withholding_amount?: number
}

export interface WithholdingSlip {
  id: number
  tax_type: WithholdingTaxType
  name: string
  contact_name: string
  contact_tax_number: string | null
  withheld_on: string
  period: string
  base_amount: number
  rate: number
  tax_amount: number
  source_id: number
  source_number: string
  sales_invoice_id: number | null
  description: string | null
  proof_number: string | null
  proof_date: string | null
  /** Data yang masih kurang untuk membuat bukti potongnya. */
  issues: string[]
}

/** Yang harus disetor untuk satu bulan dan satu jenis PPh. */
export interface WithholdingObligation {
  period: string
  tax_type: WithholdingTaxType
  count: number
  due: number
  paid: number
  remaining: number
  overpaid: number
  due_date: string | null
  payments: TaxPayment[]
}

export interface WithholdingYear {
  year: number
  obligations: WithholdingObligation[]
  /** Data perusahaan yang masih kurang untuk membuat bukti potong. */
  company_issues: string[]
  made: WithholdingSlip[]
  received: WithholdingSlip[]
}

export interface WithholdingProofPayload {
  proof_number: string | null
  proof_date: string | null
}

/** Kode objek pajak menurut daftar DJP. */
export interface TaxObject {
  code: string
  name: string
  rate: number
  tax_type: WithholdingTaxType
}

export interface CoretaxSlip extends Pick<WithholdingSlip, 'id' | 'source_id' | 'source_number' | 'contact_name' | 'contact_tax_number' | 'withheld_on' | 'tax_type' | 'name' | 'description' | 'base_amount' | 'rate' | 'tax_amount' | 'issues'> {
  object_code: string | null
  /** Kodenya usulan Finlite, belum dipilih orang. */
  object_is_suggested: boolean
  /** Tarif kode yang boleh dipilih untuk bukti ini. */
  object_rate: number
}

/** Bukti potong sebulan yang belum bernomor, dan berkas XML untuk diimpor ke Coretax. */
export interface CoretaxMonth {
  period: string
  company_issues: string[]
  numbered_count: number
  slips: CoretaxSlip[]
  objects: TaxObject[]
  file: { name: string; count: number; content: string } | null
}
