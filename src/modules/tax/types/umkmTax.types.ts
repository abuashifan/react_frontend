import type { TaxRule } from './tax.types'

export type RevenueTreatment = 'turnover' | 'returns' | 'discounts' | 'other_final' | 'not_turnover'
/** `opening` = pendapatan yang ikut saldo awal, bukan pilihan pengguna. */
export type TurnoverLine = RevenueTreatment | 'opening'

export type UmkmMonthStatus = 'future' | 'running' | 'ready' | 'nil' | 'posted' | 'partial' | 'paid' | 'settled'

export interface UmkmCalculation {
  turnover: number
  cumulative_before: number
  cumulative: number
  /** null = tidak ada bagian bebas pajak (bukan orang pribadi). */
  free_limit: number | null
  free_used: number
  taxable: number
  rate: number | null
  tax: number
  withheld_tax: number
  due: number
}

export interface UmkmMonthSummary extends UmkmCalculation {
  /** YYYY-MM */
  period: string
  over_withheld: number
  /** Bagian `withheld_tax` yang datang dari Penerimaan Penjualan. */
  withheld_recorded: number
  opening_revenue: number
  due_date: string | null
  status: UmkmMonthStatus
  posted_due: number | null
  /** Hitungan terbaru dikurangi yang sudah diposting. */
  difference: number
  paid: number
  remaining: number
  overpaid: number
  /** Nomor bukti atau catatan, hanya untuk bulan yang dibayar di luar menu Pajak (`settled`). */
  settled_note: string | null
  /** Hitungan Finlite dikurangi yang dibayar di luar menu Pajak. Positif = kurang bayar. */
  settled_gap: number
}

export interface UmkmCheck {
  level: 'info' | 'check' | 'warning'
  text: string
  source: string
}

export interface RevenueAccount {
  id: number
  code: string
  name: string
  treatment: RevenueTreatment
  /** Tebakan sistem, belum dipastikan pengguna. */
  is_guess: boolean
}

export type UmkmProblem = 'profile_incomplete' | 'general_scheme' | null

export interface UmkmYear {
  year: number
  problem: UmkmProblem
  previous_year_turnover: number | null
  recorded_previous_year_turnover: number
  deduct_returns: boolean
  checks: UmkmCheck[]
  months: UmkmMonthSummary[]
  totals: Record<'turnover' | 'taxable' | 'tax' | 'withheld_tax' | 'due' | 'paid', number>
  accounts: RevenueAccount[]
}

export interface TurnoverBreakdown {
  line: TurnoverLine
  account_id: number
  account_code: string
  account_name: string
  is_guess: boolean
  amount: number
}

export interface TaxPayment {
  id: number
  payment_date: string
  amount: number
  cash_bank_account_name: string | null
  billing_code: string | null
  ntpn: string | null
  note: string | null
  journal_entry_id: number | null
}

export interface UmkmMonth extends UmkmMonthSummary {
  problem: UmkmProblem
  deduct_returns: boolean
  breakdown: TurnoverBreakdown[]
  outside_turnover: number
  excluded_turnover: number
  /** Potongan yang diisi sendiri, di luar yang dicatat di Penerimaan Penjualan. */
  withheld_manual: number
  note: string | null
  notes: { key: string; text: string }[]
  rules: Pick<TaxRule, 'name' | 'value' | 'unit' | 'source' | 'effective_from' | 'reviewed_at'>[]
  posted_calculation: UmkmCalculation | null
  journal_entry_id: number | null
  payments: TaxPayment[]
}

export interface TurnoverTransaction {
  id: number
  number: string
  date: string
  description: string | null
  amount: number
}

export interface UmkmYearPayload {
  previous_year_turnover: number | null
  deduct_returns: boolean
}

export interface UmkmMonthPayload {
  outside_turnover: number
  excluded_turnover: number
  withheld_tax: number
  note: string | null
}

/** `amount` null menghapus tanda bulan itu. */
export interface UmkmSettledMonth {
  period: string
  amount: number | null
  note: string | null
}

export interface TaxPaymentPayload {
  payment_date: string
  amount: number
  cash_bank_account_id: number
  billing_code: string | null
  ntpn: string | null
  note: string | null
}

export type RevenueAccountChoice = { account_id: number; treatment: RevenueTreatment }
