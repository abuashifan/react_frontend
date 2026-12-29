import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { IncomeVatDifferenceDocuments } from '../components/IncomeVatDifferenceDocuments'
import { ReportParameterModal } from '../components/ReportParameterModal'
import { ReportCompactBar } from '../components/ReportCompactBar'
import { ReportError } from '../components/ReportError'
import { ReportPrintToolbar } from '../components/ReportPrintToolbar'
import { ReportPrintDocument } from '../components/ReportPrintDocument'
import { ReportExportButton } from '../components/ReportExportButton'
import { reportsApi } from '../services/reportsApi'
import { cn, formatCurrency, formatDate, todayInputValue } from '@/lib/utils'
import { toExcelNumber } from '@/lib/exportXlsx'
import { useReportParams } from '../hooks/useReportParams'
import { useReportFilterSummary } from '../hooks/useReportFilterSummary'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'
const AMOUNT = 'whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums'

/** Menjelaskan beda pendapatan Laba Rugi dengan dasar PPN di faktur, per penyebab sampai daftar transaksinya. */
export default function IncomeVatDifferencePage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'income-vat-difference', activeParams],
    queryFn: () => reportsApi.incomeVatDifference(activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`
  const toggle = (key: string) => setExpanded((prev) => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key); else next.add(key)
    return next
  })
  const statusOf = (needsCheck: boolean) => (needsCheck ? 'Perlu dicek' : 'Biasanya wajar')

  const tools = !isLoading && !isError && report ? (
    <ReportPrintToolbar
      extra={(
        <ReportExportButton
          filename={`selisih-ppn-pph-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName="Selisih PPN dan PPh"
          headers={['Uraian', 'Jumlah', 'Keterangan', 'Penjelasan']}
          rows={() => [
            ['Pendapatan di Laba Rugi', toExcelNumber(report.revenue), '', ''],
            ...report.lines.map((l) => [l.label, toExcelNumber(l.amount), statusOf(l.needs_check), l.explanation]),
            ...(report.unexplained !== 0 ? [['Selisih belum terjelaskan', toExcelNumber(report.unexplained), statusOf(true), '']] : []),
            ['Dasar PPN di faktur', toExcelNumber(report.vat_base), '', ''],
          ]}
          formats={['text', 'currency', 'text', 'text']}
        />
      )}
    />
  ) : undefined

  return (
    <WorkspaceLayout
      hideHeader
      toolbar={<ReportCompactBar params={activeParams ?? params} onOpenModal={() => setShowFilter(true)} actions={tools} />}
    >
      <div className="space-y-4">
        <div className="no-print">
          {showFilter && <ReportParameterModal open={showFilter} onClose={() => setShowFilter(false)} params={params} onChange={(p) => setParams((prev) => ({ ...prev, ...p }))} onSubmit={handleSubmit} isLoading={isLoading} />}
          <p className="mt-2 text-[11px] text-[#94a3b8]">
            PPh dilihat dari seluruh pendapatan usaha, sedangkan PPN hanya dari penjualan yang kena PPN. Jadi kedua angka ini bisa berbeda
            tanpa ada yang salah, asalkan bedanya bisa dijelaskan.
          </p>
        </div>

        {isLoading && <div className="no-print flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <div className="no-print"><ReportError onRetry={() => refetch()} /></div>}

        {!isLoading && !isError && report && activeParams && (
          <ReportPrintDocument title="Selisih PPN dan PPh" paramLabel={paramLabel} filterSummary={filterSummary}>
            <div className="space-y-4">
              {!report.is_taxable_company && (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                  Perusahaan ini belum ditandai sebagai PKP, jadi penjualan tanpa PPN memang seharusnya begitu. Laporan ini terutama berguna untuk perusahaan PKP.
                </p>
              )}
              <table className="w-full text-[12px]">
                <tbody>
                  <tr className="report-print-avoid-break border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#1e293b]">
                    <td className="px-2 py-1.5">Pendapatan di Laba Rugi</td>
                    <td className={AMOUNT}>{formatCurrency(report.revenue)}</td>
                  </tr>
                  {report.lines.map((line) => (
                    <Fragment key={line.key}>
                      <tr className="report-print-avoid-break border-b border-[#f1f5f9] text-[#334155]">
                        <td className="px-2 py-1.5">
                          <button type="button" aria-expanded={expanded.has(line.key)} onClick={() => toggle(line.key)} className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-left font-medium hover:text-[#326273]">
                            <span className="no-print text-[#94a3b8]">{expanded.has(line.key) ? '▾' : '▸'}</span>
                            {line.label}
                            <span className="font-normal text-[#94a3b8]">({line.document_count} transaksi)</span>
                            <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-medium', line.needs_check ? 'bg-amber-50 text-amber-800' : 'bg-[#f1f5f9] text-[#64748b]')}>{statusOf(line.needs_check)}</span>
                          </button>
                          <p className="mt-0.5 max-w-[640px] text-[11px] text-[#64748b]">{line.explanation}</p>
                        </td>
                        <td className={cn(AMOUNT, line.amount < 0 && 'text-red-600')}>{formatCurrency(line.amount)}</td>
                      </tr>
                      {expanded.has(line.key) && (
                        <tr>
                          <td colSpan={2} className="border-b border-[#e2e8f0] px-2 pb-2 pl-6"><IncomeVatDifferenceDocuments line={line.key} params={activeParams} /></td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {report.unexplained !== 0 && (
                    <tr className="report-print-avoid-break border-b border-[#f1f5f9] text-[#334155]">
                      <td className="px-2 py-1.5">
                        <span className="font-medium text-red-600">Selisih belum terjelaskan</span>
                        <p className="mt-0.5 max-w-[640px] text-[11px] text-[#64748b]">
                          Buku besar tidak sama dengan fakturnya. Biasanya karena ada akun pendapatan yang jenisnya diubah atau tanggal jurnal berbeda dengan tanggal faktur. Periksa di Buku Besar.
                        </p>
                      </td>
                      <td className={cn(AMOUNT, 'text-red-600')}>{formatCurrency(report.unexplained)}</td>
                    </tr>
                  )}
                  <tr className="report-print-avoid-break border-t-2 border-[#cbd5e1] bg-[#f1f5f9] font-bold text-[#1e293b]">
                    <td className="px-2 py-1.5">Dasar PPN di faktur (laporan PPN Keluaran)</td>
                    <td className={AMOUNT}>{formatCurrency(report.vat_base)}</td>
                  </tr>
                </tbody>
              </table>

              {report.lines.length === 0 && report.unexplained === 0 && (
                <p className="text-[12px] text-[#64748b]">Tidak ada selisih pada periode ini.</p>
              )}

              {report.notes.length > 0 && (
                <div className="report-print-avoid-break">
                  <p className="px-2 text-[11px] font-bold uppercase tracking-wide text-[#334155]">Perlu diingat saat lapor</p>
                  <table className="w-full text-[12px]">
                    <tbody>
                      {report.notes.map((note) => (
                        <tr key={note.key} className="border-b border-[#f1f5f9] text-[#334155]">
                          <td className="px-2 py-1.5">
                            <span className="font-medium">{note.label}</span>
                            <p className="mt-0.5 max-w-[640px] text-[11px] text-[#64748b]">{note.explanation}</p>
                          </td>
                          <td className={AMOUNT}>{formatCurrency(note.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="px-2 text-[11px] text-[#64748b]">
                Angka diambil dari catatan di Finlite, bukan dari SPT yang sudah dilaporkan. Pakai sebagai bahan pemeriksaan, lalu cocokkan dengan SPT Masa PPN dan SPT PPh.
              </p>
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
