import { cn, todayInputValue } from '@/lib/utils'
import { STATUS_LABELS } from '../lib/payrollTax'
import type { PayrollMonthSummary } from '../types/payrollTax.types'

export function PayrollStatusBadge({ month }: { month: PayrollMonthSummary }) {
  const { label, className } = STATUS_LABELS[month.status]
  const late = month.due_date !== null && month.due_date < todayInputValue() && (month.remaining > 0 || (month.status === 'draft' && month.due > 0))
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={cn('whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium', className)}>{label}</span>
      {late && <span className="whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">Lewat batas setor</span>}
    </span>
  )
}
