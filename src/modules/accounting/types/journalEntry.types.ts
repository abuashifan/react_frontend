import type { SortDirection } from '@/types/common.types'
import type { PartyLine } from './controlAccount.types'

export type JournalEntryStatus = 'draft' | 'approved' | 'posted' | 'void'

export interface JournalEntryLine extends PartyLine {
  id: number
  account_id: number
  account?: { id: number; account_code: string; account_name: string }
  department_id?: number | null
  department?: { id: number; name: string } | null
  project_id?: number | null
  project?: { id: number; name: string } | null
  description?: string | null
  debit: number
  credit: number
  line_order: number
}

export interface JournalEntry {
  id: number
  journal_number: string
  journal_date: string
  description?: string | null
  status: JournalEntryStatus
  is_system_generated: boolean
  source_type?: string | null
  source_number?: string | null
  lines: JournalEntryLine[]
  total_debit?: number
  total_credit?: number
  /**
   * Nama pembuat jurnal, dilampirkan backend dari database pusat (`users`).
   * `null` bila jurnal dibuat proses sistem atau user-nya sudah dihapus.
   */
  created_by_name?: string | null
  created_at: string
  updated_at: string
}

export interface BudgetWarning {
  account_id: number
  budget_amount: number
  actual_amount: number
  new_total: number
  overage: number
  /**
   * Opsional supaya respons dari backend versi lama tetap bertipe benar.
   *
   * Untuk `direction: 'revenue'`, melampaui anggaran berarti **target
   * terlampaui** — `state` akan `under_budget` dan UI harus menghijaukannya,
   * bukan memerahkannya.
   */
  state?: BudgetWarningState
  direction?: 'revenue' | 'expense'
  /** Anggaran mana yang tersentuh, mis. `department:7|project:all|period:annual`. */
  matched_scope?: string
}

export type BudgetWarningState =
  | 'on_budget'
  | 'under_budget'
  | 'over_budget'
  | 'no_budget'
  | 'no_actual'

export interface JournalEntryListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  date_from?: string
  date_to?: string
  /**
   * Jenis jurnal (`source_type`): satu nilai, atau beberapa dipisah koma
   * (mis. "fixed_asset_depreciation,manual_journal"). Nilai yang dikenal ada
   * di `constants/journalSourceTypes.ts`.
   */
  source_type?: string
  is_system_generated?: boolean
  /**
   * Kolom pengurutan server-side. Nilai yang didukung backend:
   * `journal_number`, `journal_date`, `status`, `created_at`, `total_debit`,
   * `total_credit`. Nilai di luar daftar itu diabaikan backend.
   */
  sort_by?: string
  sort_direction?: SortDirection
}

export interface JournalEntryLinePayload {
  account_id: number
  contact_id?: number | null
  vendor_bill_id?: number | null
  sales_invoice_id?: number | null
  department_id?: number | null
  project_id?: number | null
  description?: string | null
  debit?: number
  credit?: number
  line_order?: number
}

export interface CreateJournalEntryPayload {
  journal_date: string
  description?: string | null
  lines: JournalEntryLinePayload[]
}

export type UpdateJournalEntryPayload = Partial<CreateJournalEntryPayload>
