export interface ApVendorSummary {
  vendor_id: number
  vendor_name: string
  debit: number
  credit: number
  balance: number
  gross_ap_outstanding: number
  official_ap_balance: number
  unapplied_deposit_total: number
  net_vendor_exposure: number
  ap_accounts: {
    account_id: number
    account_code: string
    account_name: string
  }[]
}

export interface ApAgingRow {
  vendor_id: number
  vendor_name: string
  current: number
  days_1_30: number
  days_31_60: number
  days_61_90: number
  days_over_90: number
  total: number
}

export interface ApReconciliationRow {
  account_id: number
  account_code: string
  account_name: string
  gl_balance: number
  ap_balance: number
  difference: number
}

export interface ApReconciliationSummary {
  subsidiary_balance: number
  gl_ap_balance: number
  difference: number
  is_reconciled: boolean
}

export interface ApLedgerEntry {
  id: string
  date: string
  type: 'bill' | 'payment' | 'deposit_allocation' | 'return' | 'journal_bill' | 'journal_settlement' | 'other'
  number: string
  description: string
  /** Mengurangi utang (pembayaran, deposit dipakai, retur). */
  debit: number
  /** Menambah utang (faktur pembelian). */
  credit: number
  running_balance: number
  vendor_name?: string | null
}

export interface ApLedgerParams {
  date_from?: string
  date_to?: string
}

/** Buku besar utang: baris mutasi plus sisa sebelum tanggal awal filter. */
export interface ApLedgerResult {
  opening_balance: number
  entries: ApLedgerEntry[]
  /** Hanya dari buku besar satu faktur: nomor faktur dan nama pemasoknya. */
  bill_number?: string | null
  vendor_name?: string | null
}

export interface ApBillHistoryRow {
  bill_id: number | null
  bill_number: string | null
  bill_date: string | null
  due_date: string | null
  status: string | null
  grand_total: number
  opening_balance: number
  billed_amount: number
  payment_count: number
  paid_amount: number
  returned_amount: number
  closing_balance: number
  last_payment_date: string | null
  movements: ApLedgerEntry[]
}

export interface ApVendorBillHistory {
  vendor_id: number
  vendor_name: string | null
  totals: {
    bill_count: number
    opening_balance: number
    billed_amount: number
    payment_count: number
    paid_amount: number
    returned_amount: number
    closing_balance: number
  }
  bills: ApBillHistoryRow[]
}
