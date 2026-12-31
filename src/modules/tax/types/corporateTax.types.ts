import type { TaxRule } from './tax.types'
import type { TaxPayment, UmkmCheck } from './umkmTax.types'

export type CorporateProblem = 'profile_incomplete' | 'final_scheme' | 'individual' | null
export type CorporateStatus = 'running' | 'ready' | 'nil' | 'posted' | 'partial' | 'paid' | 'overpaid'

/** Kode koreksi fiskal di SPT Tahunan. */
export interface FiscalCorrectionCode {
  code: string
  label: string
  /** 1 menambah laba kena pajak, -1 menguranginya. */
  sign: 1 | -1
  /** Jenis akun yang boleh memakai kode ini. */
  for: 'revenue' | 'expense' | null
  manual: boolean
  source: string
}

export interface FiscalAccount {
  id: number
  code: string
  name: string
  type: 'revenue' | 'expense'
  amount: number
  /** null = diakui pajak apa adanya. */
  correction_code: string | null
  percent: number
  correction: number
  /** Tebakan sistem, belum dipastikan pengguna. */
  is_guess: boolean
}

export type FiscalGroup = 'group_1' | 'group_2' | 'group_3' | 'group_4' | 'building_permanent' | 'building_temporary' | 'none'
export type FiscalMethod = 'straight_line' | 'declining_balance'

export interface FiscalAsset {
  id: number
  number: string
  name: string
  category: string | null
  is_intangible: boolean
  acquired_on: string
  cost: number
  fiscal_group: FiscalGroup
  /** Masa manfaat dalam tahun; null = tidak disusutkan. */
  life: number | null
  method: FiscalMethod
  is_guess: boolean
  opening_value: number
  months: number
  fiscal_depreciation: number
  booked_depreciation: number
  closing_value: number
  is_disposed: boolean
  fiscal_gain: number
  booked_gain: number
}

export interface FiscalCorrection {
  origin: 'account' | 'asset' | 'manual'
  id: number | null
  code: string
  label: string
  source: string
  description: string
  /** Positif menambah laba kena pajak, negatif menguranginya. */
  amount: number
}

export interface FiscalLoss {
  year: number
  amount: number
  used_before: number
  available: number
  used: number
  /** Tahun terakhir rugi ini boleh dipakai. */
  last_year: number
  /** posted = dari PPh Badan yang diposting di Finlite. */
  origin: 'manual' | 'posted'
}

export type CreditCode = 'pph_22' | 'pph_23' | 'pph_24' | 'pph_25'

export interface TaxCredit {
  origin: 'slip' | 'manual'
  id: number | null
  code: CreditCode
  description: string
  amount: number
  account_id: number | null
  account_name: string | null
  proof_number: string | null
  missing_proofs: number
}

export interface CorporateTariff {
  taxable: number
  facility_applies: boolean
  facility_share: number
  facility_taxable: number
  facility_rate: number
  facility_tax: number
  normal_taxable: number
  rate: number
  normal_tax: number
  tax: number
}

export interface InstallmentMonth {
  /** YYYY-MM */
  period: string
  /** null = belum diketahui. */
  amount: number | null
  paid: number
  remaining: number
  due_date: string
  status: 'unknown' | 'nil' | 'future' | 'running' | 'due' | 'partial' | 'paid'
  payments: TaxPayment[]
}

export interface CorporateYear {
  year: number
  problem: CorporateProblem
  has_records: boolean
  profit: Record<'revenue' | 'expense' | 'outside' | 'total', number>
  accounts: FiscalAccount[]
  assets: FiscalAsset[]
  corrections: FiscalCorrection[]
  positive_corrections: number
  negative_corrections: number
  net_income: number
  losses: FiscalLoss[]
  loss_used: number
  turnover: number
  tariff: CorporateTariff
  credits: TaxCredit[]
  installments_paid: number
  credit_total: number
  /** Positif = kurang bayar, negatif = lebih bayar. */
  payable: number
  next_installment: Record<'base' | 'loss' | 'taxable' | 'tax' | 'credits' | 'months' | 'monthly', number>
  status: CorporateStatus
  posted_tax: number | null
  posted_payable: number | null
  /** Hitungan terbaru dikurangi yang sudah diposting. */
  tax_difference: number
  difference: number
  paid: number
  remaining: number
  excess_paid: number
  due_date: string | null
  journal_entry_id: number | null
  payments: TaxPayment[]
  settings: CorporateSettings
  installments: { before: number | null; after: number | null; from_month: number; is_filed: boolean; months: InstallmentMonth[] }
  checks: UmkmCheck[]
  rules: Pick<TaxRule, 'name' | 'value' | 'unit' | 'source' | 'effective_from' | 'reviewed_at'>[]
  codes: FiscalCorrectionCode[]
}

export interface CorporateSettings {
  outside_revenue: number
  outside_net_income: number
  irregular_income: number
  active_months: number
  installment_before: number | null
  installment_amount: number | null
  note: string | null
}

export interface FiscalAccountChoice {
  account_id: number
  correction_code: string | null
  percent: number
}

export interface FiscalAssetChoice {
  fixed_asset_id: number
  fiscal_group: FiscalGroup
  method: FiscalMethod
}

export interface FiscalLossPayload {
  year: number
  amount: number
  used_before: number
}

export interface CorporateEntryPayload {
  kind: 'correction' | 'credit'
  code: string
  description: string
  amount: number
  account_id?: number
  proof_number?: string | null
}
