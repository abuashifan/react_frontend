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

export interface FiscalYearStatusResponse {
  active_fiscal_year: FiscalYear
  last_closed_fiscal_year?: FiscalYear | null
  closing_required?: boolean
  locked_until?: string | null
  periods?: Array<{ month: number; year: number; label: string; is_locked: boolean }>
}

export interface FiscalYearClosingPreview {
  valid: boolean
  preview: {
    net_profit_loss: number
    journal_count: number
  }
}
