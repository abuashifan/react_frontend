export type TaxEntityType = 'individual' | 'sole_company' | 'cooperative' | 'partnership' | 'company' | 'other'
export type IncomeTaxScheme = 'final' | 'general'

export interface TaxProfile {
  entity_type: TaxEntityType | null
  registered_year: number | null
  income_tax_scheme: IncomeTaxScheme | null
  nitku: string | null
  signer_name: string | null
  signer_position: string | null
  signer_tax_number: string | null
}

export interface TaxAddon {
  /** Boleh menulis sekarang: langganan aktif atau dalam tenggang. */
  active: boolean
  state: 'none' | 'active' | 'grace' | 'expired' | 'cancelled'
  is_trial: boolean
  ends_at: string | null
  days_remaining: number | null
  /** Tautan WhatsApp penyedia; null bila nomornya belum diatur. */
  contact_url: string | null
}

export interface TaxAccount {
  key: string
  label: string
  account_code: string | null
  account_name: string | null
}

export interface TaxProfileData {
  addon: TaxAddon
  profile: TaxProfile
  company_tax_number: string | null
  accounts: TaxAccount[]
}

/** done = beres, todo = harus dikerjakan, check = hanya bila memang ada, info = tidak perlu dikerjakan di sini. */
export type TaxSetupStatus = 'done' | 'todo' | 'check' | 'info'

export interface TaxSetupGuide {
  year: number
  income_tax_scheme: IncomeTaxScheme | null
  steps: { key: string; title: string; status: TaxSetupStatus; text: string }[]
}

export type TaxRuleCategory = 'pph_final_umkm' | 'pph_23' | 'pph_4_2' | 'pph_badan' | 'pph_21' | 'spt'

export interface TaxRule {
  id: number
  code: string
  category: TaxRuleCategory
  name: string
  value: number
  unit: 'percent' | 'amount' | 'factor' | 'years' | 'life' | 'year' | 'day' | 'months'
  conditions: { entity_types?: TaxEntityType[]; construction_certificate?: string } | null
  effective_from: string
  source: string
  /** null = belum diperiksa konsultan pajak. */
  reviewed_at: string | null
}
