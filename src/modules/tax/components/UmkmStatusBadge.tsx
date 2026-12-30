import { cn, todayInputValue } from '@/lib/utils'
import type { UmkmMonthSummary } from '../types/umkmTax.types'
import { isLate, STATUS_LABELS } from './umkmLabels'

export function UmkmStatusBadge({ month }: { month: UmkmMonthSummary }) {
  const { label, className } = STATUS_LABELS[month.status]
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={cn('whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium', className)}>{label}</span>
      {isLate(month, todayInputValue()) && <span className="whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">Lewat batas setor</span>}
      {month.difference !== 0 && <span className="whitespace-nowrap rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">Hitungan berubah</span>}
    </span>
  )
}
