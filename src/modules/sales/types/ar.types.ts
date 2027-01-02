export interface ArCustomerSummary {
  customer_id: number
  customer_name: string
  customer_code: string
  total_receivable: number
  overdue_amount: number
  deposit_balance: number
  open_invoice_count: number
}

export interface ArAgingRow {
  customer_id: number
  customer_name: string
  customer_code: string
  current: number
  days_1_30: number
  days_31_60: number
  days_61_90: number
  days_over_90: number
  total: number
}

/** Bentuk bucket canonical dari backend ARAgingService. */
export interface ArAgingBuckets {
  current: number
  '1_30': number
  '31_60': number
  '61_90': number
  over_90: number
}

export interface ArAgingCustomer {
  customer_id: number
  customer_name: string
  customer_code?: string
  buckets: ArAgingBuckets
  total: number
}

/** Respons canonical `/sales/ar/aging` (objek, bukan array). */
export interface ArAgingApiResponse {
  as_of_date: string
  buckets: ArAgingBuckets
  total: number
  customers: ArAgingCustomer[]
}

export interface ArReconciliationRow {
  account_code: string
  account_name: string
  gl_balance: number
  ar_balance: number
  difference: number
}

export interface CustomerLedgerEntry {
  id: string
  date: string
  type: 'invoice' | 'receipt' | 'return' | 'deposit' | 'deposit_allocation' | 'journal_invoice' | 'journal_settlement'
  number: string
  description: string
  debit: number
  credit: number
  running_balance: number
  customer_name?: string | null
}

export interface InvoiceLedgerEntry {
  id: string
  date: string
  type: 'post' | 'payment' | 'return' | 'void' | 'deposit_allocation' | 'journal_settlement'
  number: string
  description: string
  amount: number
  running_balance: number
  customer_name?: string | null
}

/** Hasil buku besar piutang: baris mutasi plus sisa sebelum tanggal awal filter. */
export interface LedgerResult<T> {
  data: T[]
  opening_balance: number
  /** Hanya dari buku besar satu faktur: nomor faktur dan nama pelanggannya. */
  document_number?: string | null
  party_name?: string | null
}

export interface ArInvoiceHistoryRow {
  invoice_id: number | null
  invoice_number: string | null
  invoice_date: string | null
  due_date: string | null
  status: string | null
  grand_total: number
  opening_balance: number
  invoiced_amount: number
  payment_count: number
  paid_amount: number
  returned_amount: number
  closing_balance: number
  last_payment_date: string | null
  movements: CustomerLedgerEntry[]
}

export interface ArCustomerInvoiceHistory {
  customer_id: number
  customer_name: string | null
  totals: {
    invoice_count: number
    opening_balance: number
    invoiced_amount: number
    payment_count: number
    paid_amount: number
    returned_amount: number
    closing_balance: number
  }
  invoices: ArInvoiceHistoryRow[]
}

export interface ArSummaryParams {
  customer_id?: number
  as_of?: string
}

export interface ArAgingParams {
  as_of?: string
  customer_id?: number
}

export interface CustomerLedgerParams {
  date_from?: string
  date_to?: string
}

export interface InvoiceLedgerParams {
  date_from?: string
  date_to?: string
}
