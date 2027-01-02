import type { SortDirection } from '@/types/common.types'
import type { PartyLine } from '@/modules/accounting/types/controlAccount.types'
import type { WithholdingLine } from '@/modules/tax/types/withholding.types'

export type CashBankStatus = 'draft' | 'posted' | 'void'

export interface CashBankLine extends PartyLine {
  id: number
  account_id: number
  account?: { id: number; code: string; name: string }
  amount: number
  description?: string | null
}

export interface CashReceipt {
  id: number
  number: string
  receipt_date: string
  cash_bank_account_id: number
  cash_bank_account?: { id: number; code: string; name: string }
  contact_id?: number | null
  contact?: { id: number; name: string } | null
  amount: number
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  notes?: string | null
  status: CashBankStatus
  lines: CashBankLine[]
  /** Nama pembuat, dilampirkan backend dari database pusat (`users`). */
  created_by_name?: string | null
  created_at: string
}

export interface CashPayment {
  workspace_disbursement_exists?: boolean
  id: number
  number: string
  payment_date: string
  cash_bank_account_id: number
  cash_bank_account?: { id: number; code: string; name: string }
  contact_id?: number | null
  contact?: { id: number; name: string } | null
  amount: number
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  notes?: string | null
  status: CashBankStatus
  lines: (CashBankLine & WithholdingLine)[]
  /** Nama pembuat, dilampirkan backend dari database pusat (`users`). */
  created_by_name?: string | null
  created_at: string
}

export interface BankTransfer {
  id: number
  number: string
  transfer_date: string
  from_cash_bank_account_id: number
  from_cash_bank_account?: { id: number; code: string; name: string }
  to_cash_bank_account_id: number
  to_cash_bank_account?: { id: number; code: string; name: string }
  amount: number
  notes?: string | null
  status: CashBankStatus
  /** Nama pembuat, dilampirkan backend dari database pusat (`users`). */
  created_by_name?: string | null
  created_at: string
}

export interface BankReconciliationLine {
  id: number
  transaction_date: string
  description?: string | null
  amount: number
  direction: 'in' | 'out'
  source_type?: string | null
  source_number?: string | null
  is_cleared: boolean
  cleared_date?: string | null
}

export interface BankReconciliation {
  id: number
  number: string
  cash_bank_account_id: number
  cash_bank_account?: { id: number; code: string; name: string }
  statement_start_date: string
  statement_end_date: string
  statement_opening_balance: number
  statement_ending_balance: number
  notes?: string | null
  status: 'draft' | 'finalized' | 'void'
  lines: BankReconciliationLine[]
  /** Nama pembuat, dilampirkan backend dari database pusat (`users`). */
  created_by_name?: string | null
  created_at: string
}

// List params
export interface CashBankListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  date_from?: string
  date_to?: string
  amount_min?: number
  amount_max?: number
  cash_bank_account_id?: number
  /**
   * Kolom pengurutan server-side. Nilai yang didukung ditentukan allowlist
   * `$listSortable` service backend masing-masing dokumen (lihat
   * `CashPaymentService`, `CashReceiptService`, `BankTransferService`,
   * `BankReconciliationService`). Nilai di luar daftar itu diabaikan backend.
   */
  sort_by?: string
  sort_direction?: SortDirection
}

// Payloads
export interface CashBankLinePayload {
  account_id: number
  amount: number
  description?: string | null
}

export type CashPaymentLinePayload = CashBankLinePayload & Pick<WithholdingLine, 'withholding_code' | 'withholding_base'>

export interface CreateCashReceiptPayload {
  /** Kosong/`undefined` -> nomor digenerate otomatis backend. */
  receipt_number?: string
  receipt_date: string
  cash_bank_account_id: number
  contact_id?: number | null
  amount: number
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  /** Dikirim setelah pengguna memastikan nomor bukti yang sama memang benar. */
  confirm_duplicate_reference?: boolean
  notes?: string | null
  lines?: CashBankLinePayload[]
}

export interface CreateCashPaymentPayload {
  payment_date: string
  cash_bank_account_id: number
  contact_id?: number | null
  amount: number
  /** Nomor bukti asli, mis. nomor nota atau nomor pesanan marketplace. */
  external_reference?: string | null
  /** Dikirim setelah pengguna memastikan nomor bukti yang sama memang benar. */
  confirm_duplicate_reference?: boolean
  notes?: string | null
  lines?: CashPaymentLinePayload[]
}

export interface CreateBankTransferPayload {
  transfer_date: string
  from_cash_bank_account_id: number
  to_cash_bank_account_id: number
  amount: number
  notes?: string | null
}

export interface CreateBankReconciliationPayload {
  cash_bank_account_id: number
  statement_start_date: string
  statement_end_date: string
  statement_opening_balance?: number
  statement_ending_balance?: number
  notes?: string | null
}
