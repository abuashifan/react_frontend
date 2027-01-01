import type { IncomeTaxScheme } from './tax.types'
import type { TaxPayment } from './umkmTax.types'
import type { WithholdingTaxType } from './withholding.types'

export type TaxFilingKind = 'spt_unifikasi' | 'spt_21' | 'ppn' | 'spt_tahunan'
export type TaxDepositType = 'pph_final_umkm' | 'pph_21' | WithholdingTaxType | 'pph_25' | 'pph_29'
export type TaxCalendarType = TaxDepositType | TaxFilingKind
/** running = masanya belum selesai, calculate = perlu diposting dulu. */
export type TaxCalendarStatus = 'running' | 'calculate' | 'pay' | 'report' | 'done'

export interface TaxFiling {
  filed_on: string
  receipt_number: string | null
  note: string | null
  /** Pajak menurut Finlite saat ditandai. */
  amount: number | null
}

export interface TaxCalendarItem {
  type: TaxCalendarType
  /** YYYY-MM, atau YYYY untuk SPT Tahunan. */
  period: string
  due_date: string | null
  amount: number | null
  paid: number | null
  remaining: number | null
  /** Angka terbaru dikurangi yang sudah diposting atau dilaporkan. */
  difference: number
  status: TaxCalendarStatus
  filing: TaxFiling | null
  vat: { output: number; input: number } | null
  /** false = sebelum Profil Pajak dibuat, jadi tidak diingatkan. */
  is_tracked: boolean
  is_late: boolean
}

export type TaxCalendarPayment = TaxPayment & { tax_type: TaxDepositType; period: string }

export interface TaxCalendar {
  year: number
  items: TaxCalendarItem[]
  payments: TaxCalendarPayment[]
  tracked_from: string
  /** Tahun yang hari libur nasionalnya sudah tercatat. */
  holiday_years: number[]
  profile_complete: boolean
  /** true = ada kewajiban PPh 21 yang tidak ditampilkan karena pengguna tidak berhak melihat gaji. */
  payroll_hidden: boolean
  income_tax_scheme: IncomeTaxScheme | null
}

export interface TaxFilingPayload {
  filed_on: string
  receipt_number: string | null
  note: string | null
}
