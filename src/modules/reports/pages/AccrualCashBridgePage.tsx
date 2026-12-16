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

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

/** Menjelaskan selisih pendapatan Laba Rugi dengan uang yang diterima dari pelanggan. */
export default function AccrualCashBridgePage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'accrual-cash-bridge', activeParams],
    queryFn: () => reportsApi.accrualCashBridge(activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`

  const tools = !isLoading && !isError && report && !report.no_cash_accounts ? (
    <ReportPrintToolbar
      extra={(
        <ReportExportButton
          filename={`jembatan-akrual-ke-kas-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName="Jembatan Akrual ke Kas"
          headers={['Uraian', 'Jumlah']}
          rows={() => report.lines.map((l) => [l.label, toExcelNumber(l.amount)])}
          formats={['text', 'currency']}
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
            Dari pendapatan di Laba Rugi sampai uang yang benar-benar diterima dari pelanggan, langkah demi langkah. Angka diambil
            dari buku besar dan dicocokkan dengan mutasi kas.
          </p>
        </div>

        {isLoading && <div className="no-print flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <div className="no-print"><ReportError onRetry={() => refetch()} /></div>}

        {!isLoading && !isError && report && report.no_cash_accounts && (
          <div className="no-print rounded-lg border border-[#e2e8f0] bg-[#f8fafc] py-8 text-center text-[13px] text-[#64748b]">
            Belum ada akun kas/bank yang ditandai. Atur akun kas/bank di Bagan Akun terlebih dahulu.
          </div>
        )}

        {!isLoading && !isError && report && !report.no_cash_accounts && (
          <ReportPrintDocument title="Jembatan Akrual ke Kas" paramLabel={paramLabel} filterSummary={filterSummary}>
            <div className="space-y-4">
              <table className="w-full text-[12px]">
                <tbody>
                  {report.lines.map((l) => (
                    <tr
                      key={l.key}
                      className={`report-print-avoid-break ${l.type === 'total' ? 'border-t-2 border-[#cbd5e1] bg-[#f1f5f9] font-bold text-[#1e293b]' : l.type === 'subtotal' ? 'border-t border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#1e293b]' : 'text-[#334155]'}`}
                    >
                      <td className={`px-2 py-1.5 ${l.type === 'item' ? 'pl-6' : ''}`}>{l.label}</td>
                      <td className={`px-2 py-1.5 text-right tabular-nums ${l.type === 'item' && l.amount < 0 ? 'text-red-600' : ''}`}>{formatCurrency(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <table className="report-print-avoid-break w-full text-[12px]">
                <tbody>
                  <tr><td className="px-2 py-1 text-[#334155]">Saldo piutang usaha awal periode</td><td className="px-2 py-1 text-right tabular-nums">{formatCurrency(report.receivable.opening_balance)}</td></tr>
                  <tr><td className="px-2 py-1 text-[#334155]">Saldo piutang usaha akhir periode</td><td className="px-2 py-1 text-right tabular-nums">{formatCurrency(report.receivable.closing_balance)}</td></tr>
                  <tr><td className="px-2 py-1 text-[#334155]">Kas dari pelanggan menurut buku besar</td><td className="px-2 py-1 text-right tabular-nums">{formatCurrency(report.check.cash_per_ledger)}</td></tr>
                  <tr>
                    <td className="px-2 py-1 text-[#334155]">Selisih belum terjelaskan</td>
                    <td className={`px-2 py-1 text-right tabular-nums font-semibold ${report.check.balanced ? 'text-green-700' : 'text-red-600'}`}>
                      {report.check.balanced ? 'Cocok (0)' : formatCurrency(report.check.difference)}
                    </td>
                  </tr>
                </tbody>
              </table>
              {!report.check.balanced && (
                <p className="no-print text-[11px] text-red-600">
                  Ada selisih. Biasanya karena ada jurnal manual yang menyentuh akun piutang atau uang muka. Periksa jurnalnya di Buku Besar.
                </p>
              )}
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
