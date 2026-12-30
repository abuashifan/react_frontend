import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { ReportParameterModal } from '../components/ReportParameterModal'
import { ReportCompactBar } from '../components/ReportCompactBar'
import { ReportError } from '../components/ReportError'
import { TablePagination } from '@/components/shared/table/TablePagination'
import type { PaginationState } from '@/components/shared/table/TablePagination'
import { reportsApi } from '../services/reportsApi'
import { cn, formatCurrency, todayInputValue } from '@/lib/utils'
import { ReportExportButton } from '../components/ReportExportButton'
import { toExcelDate, toExcelNumber } from '@/lib/exportXlsx'
import { useReportParams } from '../hooks/useReportParams'
import { VatSumRow } from '../components/VatSumRow'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

export default function InputVatReportPage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 50 })

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'input-vat', activeParams],
    queryFn: () => reportsApi.inputVat(activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const rows = useMemo(() => report?.rows ?? [], [report])
  const totals = report?.totals

  const pagedRows = useMemo(() => {
    const start = pagination.pageIndex * pagination.pageSize
    return rows.slice(start, start + pagination.pageSize)
  }, [rows, pagination])

  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false); setPagination((p) => ({ ...p, pageIndex: 0 })) }

  return (
    <WorkspaceLayout
      hideHeader
      toolbar={<ReportCompactBar params={activeParams ?? params} onOpenModal={() => setShowFilter(true)} />}
    >
      <div className="space-y-4">
        {showFilter && <ReportParameterModal open={showFilter} onClose={() => setShowFilter(false)} params={params} onChange={(p) => setParams((prev) => ({ ...prev, ...p }))} onSubmit={handleSubmit} isLoading={isLoading} />}

        {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <ReportError onRetry={() => refetch()} />}

        {!isLoading && !isError && report && rows.length > 0 && (
          <div className="flex justify-end">
            <ReportExportButton
              variant="outline"
              filename={`ppn-masukan-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
              sheetName="PPN Masukan"
              headers={['Jenis', 'No Dokumen', 'Faktur Asal', 'No Faktur Pajak', 'Tanggal', 'Pemasok', 'DPP', 'PPN', 'Total']}
              rows={() => rows.map((r) => [r.type === 'return' ? 'Retur' : 'Faktur', r.bill_number, r.source_bill_number ?? '', r.vendor_invoice_number ?? '', toExcelDate(r.bill_date), r.vendor_name ?? '', toExcelNumber(r.dpp), toExcelNumber(r.ppn), toExcelNumber(r.total)])}
              formats={['text', 'text', 'text', 'text', 'date', 'text', 'currency', 'currency', 'currency']}
            />
          </div>
        )}

        {!isLoading && !isError && report && (
          <div className="overflow-auto rounded-lg border border-[#e2e8f0]">
            <table className="w-full text-[12px]">
              <thead className="bg-[#f8fafc]">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">No Dokumen</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">No Faktur Pajak</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemasok</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">DPP</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">PPN</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {pagedRows.map((r) => (
                  <tr key={`${r.type}-${r.id}`} className="hover:bg-[#f8fafc]">
                    <td className="px-3 py-1.5 font-mono text-[11px] text-[#5c9ead]">
                      {r.bill_number}
                      {r.type === 'return' && <span className="block font-sans text-[#64748b]">Retur dari {r.source_bill_number}</span>}
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-[#64748b]">{r.vendor_invoice_number ?? '-'}</td>
                    <td className="px-3 py-1.5 tabular-nums text-[#64748b]">{r.bill_date}</td>
                    <td className="px-3 py-1.5 text-[#334155]">{r.vendor_name ?? '-'}</td>
                    <td className={cn('whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-[#334155]', r.dpp < 0 && 'text-red-600')}>{formatCurrency(r.dpp)}</td>
                    <td className={cn('whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-[#334155]', r.ppn < 0 && 'text-red-600')}>{formatCurrency(r.ppn)}</td>
                    <td className={cn('whitespace-nowrap px-3 py-1.5 text-right font-semibold tabular-nums text-[#1e293b]', r.total < 0 && 'text-red-600')}>{formatCurrency(r.total)}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-[#94a3b8]">Tidak ada faktur atau retur PPN masukan pada periode ini.</td></tr>
                )}
              </tbody>
              {totals && rows.length > 0 && (
                <tfoot className="border-t-2 border-[#cbd5e1] bg-[#f1f5f9]">
                  {totals.return_count > 0 && (
                    <>
                      <VatSumRow labelSpan={4} label={`Faktur (${totals.bill_count})`} sums={totals.bills} />
                      <VatSumRow labelSpan={4} label={`Retur (${totals.return_count})`} sums={totals.returns} />
                    </>
                  )}
                  <VatSumRow labelSpan={4} strong label={totals.return_count > 0 ? 'Total setelah retur' : `Total (${totals.bill_count} faktur)`} sums={totals} />
                </tfoot>
              )}
            </table>
            {rows.length > 0 && <TablePagination pagination={pagination} totalRows={rows.length} onChange={setPagination} isFetching={isLoading} />}
          </div>
        )}

        {!isLoading && !isError && (totals?.return_count ?? 0) > 0 && (
          <p className="text-[12px] text-[#64748b]">
            Retur mengurangi PPN Masukan di bulan barang dikembalikan, bukan di bulan fakturnya. Buat nota retur di Coretax pada hari barang
            dikembalikan, dengan nomor faktur pajak di baris retur itu, lalu sampaikan ke pemasok.
          </p>
        )}
      </div>
    </WorkspaceLayout>
  )
}
