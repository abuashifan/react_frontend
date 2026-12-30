import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useTurnoverTransactions } from '../hooks/useUmkmTax'
import type { TurnoverBreakdown, UmkmMonth } from '../types/umkmTax.types'
import { lineInfo } from './umkmLabels'

function Transactions({ period, row }: { period: string; row: TurnoverBreakdown }) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const { data, isLoading, isError } = useTurnoverTransactions(period, row.line, row.account_id)
  if (isLoading) return <p className="py-2 text-[12px] text-[#64748b]">Memuat daftar...</p>
  if (isError) return <p className="py-2 text-[12px] text-red-500">Gagal memuat daftar transaksi.</p>

  return (
    <div className="overflow-x-auto pb-2">
      <table className="w-full min-w-[480px] text-[12px]">
        <tbody>
          {data?.data.map((item) => (
            <tr key={item.id} className="border-t border-[#f1f5f9] text-[#475569]">
              <td className="whitespace-nowrap py-1.5 pr-4 tabular-nums">{formatDate(item.date)}</td>
              <td className="whitespace-nowrap py-1.5 pr-4">
                {can('accounting.journals.view')
                  ? <button type="button" className="text-[#5c9ead] hover:underline" onClick={() => openRecordTab({ label: item.number, path: `/accounting/journals/${item.id}` })}>{item.number}</button>
                  : item.number}
              </td>
              <td className="w-full py-1.5 pr-2">{item.description ?? '-'}</td>
              <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{formatCurrency(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Semua pendapatan bulan itu: yang ikut dihitung, yang tidak, dan sebabnya. */
export function TurnoverBreakdownList({ month }: { month: UmkmMonth }) {
  const [open, setOpen] = useState<string | null>(null)
  if (month.breakdown.length === 0) return <p className="text-[13px] text-[#64748b]">Belum ada pendapatan yang diposting di bulan ini.</p>

  const lines = [...new Set(month.breakdown.map((row) => row.line))]
  return (
    <div className="space-y-4">
      {lines.map((line) => {
        const info = lineInfo(line, month.deduct_returns)
        return (
          <div key={line}>
            <p className="text-[13px] font-semibold text-[#24323a]">
              {info.title}{' '}
              <span className={info.counted ? 'text-[12px] font-medium text-emerald-700' : 'text-[12px] font-medium text-[#64748b]'}>{info.counted ? 'ikut dihitung' : 'tidak dihitung'}</span>
            </p>
            <p className="text-[12px] text-[#64748b]">{info.reason}</p>
            <ul className="mt-1 divide-y divide-[#f1f5f9] border-t border-[#d9e2e5]">
              {month.breakdown.filter((row) => row.line === line).map((row) => {
                const key = `${row.line}-${row.account_id}`
                const Icon = open === key ? ChevronDown : ChevronRight
                return (
                  <li key={key}>
                    <button type="button" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)} className="flex min-h-10 w-full items-center gap-2 py-1.5 text-left text-[13px] text-[#24323a] hover:bg-[#f8fbfc]">
                      <Icon className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                      <span className="flex-1">
                        <span className="tabular-nums text-[#64748b]">{row.account_code}</span> {row.account_name}
                        {row.is_guess && <span className="ml-1 text-[11px] text-amber-700">(tebakan)</span>}
                      </span>
                      <span className="tabular-nums">{formatCurrency(row.amount)}</span>
                    </button>
                    {open === key && <Transactions period={month.period} row={row} />}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
