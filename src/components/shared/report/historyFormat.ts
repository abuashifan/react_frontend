import { formatCurrency } from '@/lib/utils'

/** Saldo sebagai teks; saldo negatif berarti lebih bayar. */
export function balanceText(value: number): string {
  return `${formatCurrency(Math.abs(value))}${value < 0 ? ' (lebih bayar)' : ''}`
}

export interface PaymentState {
  label: string
  className: string
}

/** Status pelunasan satu faktur untuk label di laporan riwayat piutang/utang. */
export function paymentState(closingBalance: number, grandTotal: number, dueDate: string | null, today: string): PaymentState {
  if (closingBalance <= 0) return { label: 'Lunas', className: 'bg-[#dcfce7] text-[#065F46]' }
  if (dueDate && dueDate < today) return { label: 'Lewat jatuh tempo', className: 'bg-[#fee2e2] text-[#991B1B]' }
  if (closingBalance < grandTotal) return { label: 'Dibayar sebagian', className: 'bg-[#fef3c7] text-[#92400E]' }
  return { label: 'Belum dibayar', className: 'bg-[#e2e8f0] text-[#334155]' }
}
