import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { formatCurrency, formatDate } from '@/lib/utils'
import { reportsApi } from '../services/reportsApi'
import type { IncomeVatDifferenceDocument, ReportParams } from '../types/reports.types'
import { ReportError } from './ReportError'
import { UntaxedReasonDialog } from './UntaxedReasonDialog'

const UNTAXED_LINES = ['untaxed_with_reason', 'untaxed_without_reason']

interface IncomeVatDifferenceDocumentsProps {
  line: string
  params: ReportParams
}

/** Transaksi yang membentuk satu baris laporan Selisih PPN dan PPh. */
export function IncomeVatDifferenceDocuments({ line, params }: IncomeVatDifferenceDocumentsProps) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const [editing, setEditing] = useState<IncomeVatDifferenceDocument | null>(null)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'income-vat-difference', 'documents', line, params],
    queryFn: () => reportsApi.incomeVatDifferenceDocuments(line, params),
  })
  const rows = data?.data.rows ?? []
  const hasReason = UNTAXED_LINES.includes(line)

  if (isLoading) return <p className="py-2 text-[12px] text-[#64748b]">Memuat daftar...</p>
  if (isError) return <ReportError onRetry={() => refetch()} />

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[12px]">
          <tbody>
            {rows.map((row) => {
              const path = row.type === 'invoice' ? `/sales/invoices/${row.id}` : `/accounting/journals/${row.id}`
              const canOpen = can(row.type === 'invoice' ? 'sales.invoices.view' : 'accounting.journals.view')
              return (
                <tr key={`${row.type}-${row.id}`} className="report-print-avoid-break border-t border-[#f1f5f9] text-[#475569]">
                  <td className="whitespace-nowrap py-1.5 pr-4">{formatDate(row.date)}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4">
                    {canOpen ? (
                      <button type="button" className="text-[#5c9ead] hover:underline" onClick={() => openRecordTab({ label: row.number, path })}>{row.number}</button>
                    ) : row.number}
                  </td>
                  <td className="w-full py-1.5 pr-2">
                    {row.description ?? '-'}
                    {row.untaxed_reason && <span className="block text-[11px] text-[#64748b]">Alasan: {row.untaxed_reason}</span>}
                  </td>
                  {hasReason && can('sales.invoices.edit') && (
                    <td className="no-print py-1 pr-2 text-right">
                      <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setEditing(row)}>
                        {row.untaxed_reason ? 'Ubah Alasan' : 'Isi Alasan'}
                      </Button>
                    </td>
                  )}
                  <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{formatCurrency(row.amount)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {editing && <UntaxedReasonDialog invoice={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
