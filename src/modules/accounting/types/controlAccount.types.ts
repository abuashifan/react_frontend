/** Akun utang usaha (`payable`) atau piutang usaha (`receivable`): barisnya wajib punya pemasok atau pelanggan. */
export type ControlAccountType = 'payable' | 'receivable'

export interface ControlAccounts {
  payable: number[]
  receivable: number[]
}

/** Tagihan atau faktur yang masih bersisa. */
export interface OpenControlDocument {
  id: number
  number: string
  date: string | null
  due_date: string | null
  balance_due: number
}

/** Isian tambahan di baris Jurnal Umum, Pembayaran Lainnya, dan Penerimaan Lainnya. */
export interface PartyLine {
  contact_id?: number | null
  contact?: { id: number; name: string } | null
  /** Tagihan atau faktur yang dikurangi baris ini. */
  vendor_bill_id?: number | null
  vendor_bill?: { id: number; bill_number: string } | null
  sales_invoice_id?: number | null
  sales_invoice?: { id: number; invoice_number: string } | null
}

/** Tanda pada faktur yang sebenarnya dicatat lewat jurnal atau dokumen kas. */
export interface JournalOrigin {
  from_journal?: boolean
  source_type?: string | null
  source_id?: number | null
  source_number?: string | null
}
