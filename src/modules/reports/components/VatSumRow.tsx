import { cn, formatCurrency } from '@/lib/utils'
import type { VatSums } from '../types/reports.types'

/** Baris jumlah di kaki laporan PPN Keluaran dan PPN Masukan. */
export function VatSumRow({ label, sums, labelSpan, strong = false }: { label: string; sums: VatSums; labelSpan: number; strong?: boolean }) {
  const amount = (value: number) => (
    <td className={cn('whitespace-nowrap px-3 py-2 text-right tabular-nums text-[#1e293b]', strong && 'font-bold', value < 0 && 'text-red-600')}>{formatCurrency(value)}</td>
  )
  return (
    <tr>
      <td colSpan={labelSpan} className={cn('px-3 py-2 text-[11px] uppercase tracking-wide text-[#334155]', strong ? 'font-bold' : 'font-medium')}>{label}</td>
      {amount(sums.dpp)}
      {amount(sums.ppn)}
      {amount(sums.total)}
    </tr>
  )
}
