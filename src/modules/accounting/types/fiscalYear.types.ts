export type FiscalYearStatus = 'open' | 'closed'

export interface FiscalYear {
  id: number
  year: number
  start_date: string
  end_date: string
  status: FiscalYearStatus
  locked_until?: string | null
  closed_at?: string | null
}

/** Hasil penutupan: laba (atau rugi bila negatif) yang masuk Laba Ditahan dan jurnalnya. */
export interface FiscalYearClosingSummary {
  amount: number
  journal_entry_id: number | null
  journal_number: string | null
}

export interface ClosedFiscalYear extends FiscalYear {
  closing?: FiscalYearClosingSummary | null
}

export interface FiscalYearStatusResponse {
  active_fiscal_year: FiscalYear
  last_closed_fiscal_year?: ClosedFiscalYear | null
  closing_required?: boolean
  locked_until?: string | null
  periods?: Array<{ month: number; year: number; label: string; is_locked: boolean }>
}

export interface FiscalYearClosingPreview {
  valid: boolean
  preview: {
    net_profit_loss: number
    /** Laba tahun-tahun lama yang belum pernah dipindahkan ke Laba Ditahan. */
    prior_years_profit_loss: number
    transferred_amount: number
    retained_earnings_account: { account_code: string | null; account_name: string | null }
    journal_count: number
    warnings?: Record<string, string[]>
  }
}
