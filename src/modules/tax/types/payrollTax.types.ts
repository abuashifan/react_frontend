import type { TaxRule } from './tax.types'
import type { TaxPayment } from './umkmTax.types'

/** Pegawai tetap, tidak tetap dibayar bulanan, harian atau borongan, dan bukan pegawai. */
export type EmployeeKind = 'permanent' | 'monthly' | 'daily' | 'non_employee'
export type PtkpStatus = 'TK/0' | 'TK/1' | 'TK/2' | 'TK/3' | 'K/0' | 'K/1' | 'K/2' | 'K/3'
/** company = pajaknya diberikan sebagai tunjangan, jadi gaji bersih karyawan tidak berkurang. */
export type TaxBorneBy = 'employee' | 'company'
export type PayrollStatus = 'empty' | 'draft' | 'posted' | 'partial' | 'paid' | 'nil'
/** full = gaji dan pajaknya, tax_only = pajaknya saja, none = tanpa jurnal. */
export type PayrollJournalMode = 'full' | 'tax_only' | 'none'

export interface PayrollEmployeePayload {
  /** null = buat kontak baru dari `name`. */
  contact_id: number | null
  name: string | null
  tax_number: string | null
  kind: EmployeeKind
  position: string | null
  start_period: string | null
  last_period: string | null
  tax_borne: TaxBorneBy
  object_code: string | null
  expense_account_id: number | null
  department_id: number | null
  ptkp_status: PtkpStatus
  outside_months: number
  outside_gross: number
  outside_deductions: number
  outside_tax: number
  prior_net: number
  prior_tax: number
  annualized: boolean
}

export interface PayrollEmployee extends PayrollEmployeePayload {
  id: number
  contact_id: number
  name: string
  expense_account_name: string | null
  department_name: string | null
  /** Kategori tarif efektif bulanan. */
  category: 'A' | 'B' | 'C'
  has_payroll: boolean
  /** Jumlah setahun. */
  gross: number
  tax: number
}

export interface PayrollMonthSummary {
  /** YYYY-MM */
  period: string
  people: number
  gross: number
  cash: number
  deductions: number
  net_pay: number
  /** Pajak menurut data terbaru dikurangi yang diposting. */
  difference: number
  tax: number
  credit_used: number
  due: number
  due_date: string | null
  paid: number
  remaining: number
  /** Kelebihan yang mengurangi setoran bulan berikutnya. */
  credit_next: number
  status: PayrollStatus
}

export interface PayrollYear {
  year: number
  months: PayrollMonthSummary[]
  employees: PayrollEmployee[]
  object_codes: { code: string; label: string }[]
  ptkp: { status: PtkpStatus; category: string; amount: number }[]
}

export interface PayrollLinePayload {
  salary: number
  allowance: number
  bonus: number
  insurance: number
  in_kind: number
  pension: number
  zakat: number
  other_deduction: number
  excluded_amount: number
  days: number
}

export interface TaxLayer {
  amount: number
  rate: number
  tax: number
}

interface EffectiveRate {
  bracket: { above: number; up_to: number | null }
  rate: number
}

export interface AnnualPayrollCalculation {
  parts: Record<'salary' | 'allowance' | 'insurance' | 'in_kind' | 'bonus' | 'tax_allowance' | 'outside', number>
  gross: number
  months: number
  occupation: number
  pension: number
  zakat: number
  net: number
  annualized: boolean
  prior_net: number
  yearly_net: number
  ptkp: number
  taxable: number
  layers: TaxLayer[]
  full_year_tax: number
  tax: number
  prior_tax: number
  withheld: number
  outside_tax: number
}

export type PayrollCalculation = { gross: number; without_tax_id: boolean } & (
  | ({ method: 'ter_monthly'; category: 'A' | 'B' | 'C' } & EffectiveRate)
  | ({ method: 'ter_daily'; days: number; daily_average: number } & EffectiveRate)
  | { method: 'daily_progressive'; days: number; daily_average: number; base_percent: number; base: number; layers: TaxLayer[] }
  | { method: 'service'; excluded: number; taxed_gross: number; base_percent: number; base: number; layers: TaxLayer[] }
  | { method: 'final'; annual: AnnualPayrollCalculation }
)

export interface PayrollRow extends PayrollLinePayload {
  employee_id: number
  name: string
  position: string | null
  kind: EmployeeKind
  ptkp_status: PtkpStatus
  has_tax_id: boolean
  tax_borne: TaxBorneBy
  gross: number
  tax: number
  tax_allowance: number
  cash: number
  deductions: number
  net_pay: number
  /** Masa pajak terakhir: pajak setahun dikurangi yang sudah dipotong. */
  is_final: boolean
  difference: number
  calculation: PayrollCalculation
  issues: { level: 'warning' | 'check'; text: string }[]
}

export interface PayrollMonth extends PayrollMonthSummary {
  rows: PayrollRow[]
  /** Yang bekerja di bulan ini tetapi belum ada di daftar. */
  available: { id: number; name: string; kind: EmployeeKind; position: string | null }[]
  earlier_drafts: string[]
  can_copy: boolean
  journal_mode: PayrollJournalMode | null
  journal_date: string | null
  journal_entry_id: number | null
  credit_account_name: string | null
  last_journal: { journal_mode: PayrollJournalMode; credit_account_id: number | null; credit_account_name: string | null; is_cash_bank: boolean } | null
  checks: { level: 'info' | 'check' | 'warning'; text: string; source: string | null }[]
  rules: Pick<TaxRule, 'name' | 'value' | 'unit' | 'source' | 'effective_from' | 'reviewed_at'>[]
  payments: TaxPayment[]
}

export interface PayrollPostPayload {
  journal_mode: PayrollJournalMode
  credit_account_id: number | null
  journal_date: string | null
}
