import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { ReportParameterModal } from '../components/ReportParameterModal'
import { ReportCompactBar } from '../components/ReportCompactBar'
import { ReportError } from '../components/ReportError'
import { ReportPrintToolbar } from '../components/ReportPrintToolbar'
import { ReportPrintDocument } from '../components/ReportPrintDocument'
import { ReportExportButton } from '../components/ReportExportButton'
import { reportsApi } from '../services/reportsApi'
import { formatCurrency, formatDate, todayInputValue } from '@/lib/utils'
import { toExcelNumber } from '@/lib/exportXlsx'
import { useReportParams } from '../hooks/useReportParams'
import { useReportFilterSummary } from '../hooks/useReportFilterSummary'
import type { CashFlowAmounts } from '../types/reports.types'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

type View = 'net' | 'cash_in' | 'cash_out'

const VIEWS: { value: View; label: string }[] = [
  { value: 'net', label: 'Bersih' },
  { value: 'cash_in', label: 'Kas masuk' },
  { value: 'cash_out', label: 'Kas keluar' },
]

const EMPTY: CashFlowAmounts = { cash_in: 0, cash_out: 0, net: 0 }

/** Arus kas langsung dengan satu kolom per departemen; jumlah kolom = total laporan biasa. */
export default function CashFlowDepartmentReportPage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)
  const [view, setView] = useState<View>('net')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'cash-flow-department', activeParams],
    queryFn: () => reportsApi.cashFlowDepartment(activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const summary = report?.summary
  const sections = report?.sections ?? []
  const departments = report?.departments ?? []
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`
  const viewLabel = VIEWS.find((v) => v.value === view)?.label ?? ''

  const valueOf = (map: Record<string, CashFlowAmounts>, key: string): number => (map[key] ?? EMPTY)[view]
  const totalOf = (map: Record<string, CashFlowAmounts>): number => departments.reduce((sum, d) => sum + valueOf(map, d.key), 0)
  const colour = (n: number) => (view === 'cash_out' ? 'text-red-600' : view === 'cash_in' ? 'text-green-700' : n < 0 ? 'text-red-600' : 'text-[#1e293b]')
  const cell = (n: number) => (n ? formatCurrency(n) : '-')

  const tools = !isLoading && !isError && report && !report.no_cash_accounts && summary ? (
    <ReportPrintToolbar
      extra={sections.length > 0 && (
        <ReportExportButton
          filename={`arus-kas-per-departemen-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName="Arus Kas per Departemen"
          headers={['Aktivitas', 'Akun', ...departments.map((d) => d.name), 'Total']}
          rows={() => sections.flatMap((s) => s.lines.map((l) => [
            s.label,
            l.account_name,
            ...departments.map((d) => toExcelNumber(valueOf(l.by_department, d.key))),
            toExcelNumber(totalOf(l.by_department)),
          ]))}
          formats={['text', 'text', ...departments.map(() => 'currency' as const), 'currency']}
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
          {showFilter && <ReportParameterModal open={showFilter} onClose={() => setShowFilter(false)} params={params} onChange={(p) => setParams((prev) => ({ ...prev, ...p }))} onSubmit={handleSubmit} isLoading={isLoading} dimensions={{ department: true }} />}

          <p className="mt-2 text-[11px] text-[#94a3b8]">
            Kas masuk dan keluar aktual dibagi per departemen. Pembayaran faktur/tagihan mengikuti departemen di baris
            faktur/tagihannya; uang muka yang belum dialokasikan masuk &ldquo;Tanpa departemen&rdquo;.
          </p>

          <div className="mt-2 inline-flex overflow-hidden rounded-md border border-[#cbd5e1]" role="group" aria-label="Tampilkan">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setView(v.value)}
                aria-pressed={view === v.value}
                className={`px-3 py-1 text-[12px] ${view === v.value ? 'bg-[#1e293b] text-white' : 'bg-white text-[#334155] hover:bg-[#f1f5f9]'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading && <div className="no-print flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <div className="no-print"><ReportError onRetry={() => refetch()} /></div>}

        {!isLoading && !isError && report && report.no_cash_accounts && (
          <div className="no-print rounded-lg border border-[#e2e8f0] bg-[#f8fafc] py-8 text-center text-[13px] text-[#64748b]">
            Belum ada akun kas/bank yang ditandai. Atur akun kas/bank di Bagan Akun terlebih dahulu.
          </div>
        )}

        {!isLoading && !isError && report && !report.no_cash_accounts && summary && (
          <ReportPrintDocument title={`Arus Kas per Departemen — ${viewLabel}`} paramLabel={paramLabel} filterSummary={filterSummary}>
            <div className="space-y-4">
              {/* Tanpa overflow-x-auto: ReportPrintDocument mengukur lebar isi untuk mengecilkannya agar muat di kertas. */}
              <div>
                <table className="w-max min-w-full text-[12px]">
                  <thead>
                    <tr className="report-print-avoid-break border-b border-[#cbd5e1]">
                      <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Aktivitas / Akun</th>
                      {departments.map((d) => (
                        <th key={d.key} className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">{d.name}</th>
                      ))}
                      <th className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sections.map((section) => (
                      <Fragment key={section.key}>
                        <tr className="report-print-avoid-break bg-[#f8fafc]">
                          <td className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-[#334155]">{section.label}</td>
                          {departments.map((d) => {
                            const n = valueOf(section.subtotal_by_department, d.key)
                            return <td key={d.key} className={`px-2 py-1 text-right tabular-nums font-bold ${colour(n)}`}>{cell(n)}</td>
                          })}
                          <td className={`px-2 py-1 text-right tabular-nums font-bold ${colour(totalOf(section.subtotal_by_department))}`}>{cell(totalOf(section.subtotal_by_department))}</td>
                        </tr>
                        {section.lines.map((line, i) => (
                          <tr key={`${section.key}-${line.account_id ?? i}`}>
                            <td className="px-2 py-0.5 pl-6 text-[#334155]">{line.account_code ? <span className="text-[#64748b]">{line.account_code} · </span> : null}{line.account_name}</td>
                            {departments.map((d) => {
                              const n = valueOf(line.by_department, d.key)
                              return <td key={d.key} className={`px-2 py-0.5 text-right tabular-nums ${colour(n)}`}>{cell(n)}</td>
                            })}
                            <td className={`px-2 py-0.5 text-right tabular-nums font-medium ${colour(totalOf(line.by_department))}`}>{cell(totalOf(line.by_department))}</td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                    {sections.length === 0 && (
                      <tr><td colSpan={departments.length + 2} className="py-8 text-center text-[#94a3b8]">Tidak ada pergerakan kas pada periode ini.</td></tr>
                    )}
                  </tbody>
                  {sections.length > 0 && (
                    <tfoot>
                      <tr className="report-print-avoid-break border-t-2 border-[#cbd5e1] bg-[#f1f5f9]">
                        <td className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#334155]">Total {viewLabel.toLowerCase()}</td>
                        {departments.map((d) => {
                          const n = valueOf(summary.by_department, d.key)
                          return <td key={d.key} className={`px-2 py-1.5 text-right tabular-nums font-bold ${colour(n)}`}>{cell(n)}</td>
                        })}
                        <td className={`px-2 py-1.5 text-right tabular-nums font-bold ${colour(totalOf(summary.by_department))}`}>{cell(totalOf(summary.by_department))}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <table className="report-print-avoid-break w-full text-[12px]">
                <tbody>
                  <tr>
                    <td className="px-2 py-1 text-[#334155]">Saldo Awal Kas</td>
                    <td className="px-2 py-1 text-right tabular-nums font-semibold text-[#334155]">{formatCurrency(summary.opening_cash_balance)}</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-1 text-[#334155]">Arus Kas Bersih (semua departemen)</td>
                    <td className={`px-2 py-1 text-right tabular-nums font-semibold ${summary.net_cash_flow < 0 ? 'text-red-600' : 'text-green-700'}`}>{formatCurrency(summary.net_cash_flow)}</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-1 text-[#334155]">Saldo Akhir Kas</td>
                    <td className="px-2 py-1 text-right tabular-nums font-semibold text-[#1e293b]">{formatCurrency(summary.ending_cash_balance)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
