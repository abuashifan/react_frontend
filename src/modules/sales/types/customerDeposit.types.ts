import type { DepositAllocationRow, DepositRefundRow } from '@/types/deposit.types'

export type CustomerDepositStatus = 'draft' | 'posted' | 'partially_allocated' | 'fully_allocated' | 'refunded' | 'void'

export interface CustomerDeposit {
  id: number
  number: string
  date: string
  customer_id: number
  customer?: { id: number; code: string; name: string }
  cash_bank_account_id: number
  cash_bank_account?: { id: number; name: string; code: string }
  amount: number
  allocated_amount: number
  remaining_amount: number
  status: CustomerDepositStatus
  notes?: string | null
  sales_order_id?: number | null
  /** Hanya ada di detail satu uang muka. */
  allocations?: DepositAllocationRow[]
  refunds?: DepositRefundRow[]
  created_at: string
  updated_at: string
}

export interface CustomerDepositListParams {
  page: number
  per_page: number
  search?: string
  /** Satu status, atau beberapa dipisah koma (mis. "draft,posted"). */
  status?: string
  customer_id?: number
  date_from?: string
  date_to?: string
}

export interface CreateCustomerDepositPayload {
  customer_id: number
  date: string
  cash_bank_account_id: number
  amount: number
  sales_order_id?: number | null
  notes?: string | null
}

export interface AllocateDepositPayload {
  amount: number
  /** Tanggal jurnal alokasi; tanpa ini backend memakai tanggal faktur. */
  allocation_date?: string
  source_context?: 'sales_invoice' | 'sales_receipt'
  notes?: string
}

/** Satu baris dari `/sales/customer-deposits/available`. */
export interface AvailableCustomerDeposit {
  id: number
  deposit_number: string
  deposit_date: string | null
  customer_id: number
  amount: number
  allocated_amount: number
  remaining_amount: number
  sales_order_id: number | null
  sales_order_number: string | null
  match_strength: 'sales_order' | 'customer_only'
}

export interface AvailableCustomerDeposits {
  customer_id: number
  unapplied_total: number
  deposits: AvailableCustomerDeposit[]
}
