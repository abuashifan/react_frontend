/** Satu pemakaian uang muka yang masih berlaku di sebuah faktur atau tagihan. */
export interface DepositAllocationRow {
  id: number
  date: string | null
  amount: number
  document_id: number
  document_number: string | null
  document_date: string | null
}

/** Satu refund uang muka yang masih berlaku; `id` adalah jurnal refundnya. */
export interface DepositRefundRow {
  id: number
  date: string
  amount: number
  cash_bank_account_name: string | null
  journal_number: string
}

export interface DepositRefundPayload {
  amount: number
  refund_date: string
  cash_bank_account_id: number
  reason: string | null
}
