import { useState } from 'react'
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
import type { CashBasisRow } from '../types/reports.types'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-')
  const idx = Number(m) - 1
  return MONTHS[idx] ? `${MONTHS[idx]} ${y}` : ym
}

type Split = 'month' | 'department'

const CORE_ROWS = ['receipt_current', 'other_income', 'refund']
const ADVANCE_ROWS = ['receipt_advance', 'deposit']

/** Pendapatan dari uang yang benar-benar masuk; pembayaran di muka dipisah dan tidak ikut subtotal utama. */
export default function CashBasisIncomeReportPage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)
  const [split, setSplit] = useState<Split>('month')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'cash-basis-income', activeParams],
    queryFn: () => reportsApi.cashBasisIncome(activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`

  const columns = split === 'month'
    ? (report?.months ?? []).map((m) => ({ key: m, label: monthLabel(m) }))
    : (report?.departments ?? []).map((d) => ({ key: d.key, label: d.name }))
  const valueOf = (row: CashBasisRow, key: string): number => (split === 'month' ? row.by_month[key] : row.by_department[key]) ?? 0
  const cell = (n: number) => (n ? formatCurrency(n) : '-')
  const rowByKey = (key: string) => report?.rows.find((r) => r.key === key)

  const tools = !isLoading && !isError && report && !report.no_cash_accounts ? (
    <ReportPrintToolbar
      extra={report.rows.length > 0 && (
        <ReportExportButton
          filename={`pendapatan-basis-kas-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName="Pendapatan Basis Kas"
          headers={['Uraian', ...columns.map((c) => c.label), 'Total']}
          rows={() => [
            ...CORE_ROWS, 'subtotal_core', ...ADVANCE_ROWS, 'subtotal_all', 'receipt_tax',
          ].map((k) => {
            const row = k === 'subtotal_core' ? report.income_without_advance : k === 'subtotal_all' ? report.income_with_advance : rowByKey(k)
            if (!row) return ['', ...columns.map(() => ''), '']
            return [row.label, ...columns.map((c) => toExcelNumber(valueOf(row, c.key))), toExcelNumber(row.total)]
          })}
          formats={['text', ...columns.map(() => 'currency' as const), 'currency']}
        />
      )}
    />
  ) : undefined

  const renderRow = (row: CashBasisRow | undefined, opts: { strong?: boolean; muted?: boolean; indent?: boolean } = {}) => {
    if (!row) return null
    const cls = opts.strong ? 'bg-[#f1f5f9] font-bold text-[#1e293b]' : opts.muted ? 'text-[#94a3b8]' : 'text-[#334155]'
    return (
      <tr key={row.key + (opts.strong ? '-s' : '')} className={`report-print-avoid-break ${cls}`}>
        <td className={`px-2 py-1 ${opts.indent ? 'pl-6' : ''}`}>{row.label}</td>
        {columns.map((c) => <td key={c.key} className="px-2 py-1 text-right tabular-nums">{cell(valueOf(row, c.key))}</td>)}
        <td className="px-2 py-1 text-right tabular-nums font-semibold">{cell(row.total)}</td>
      </tr>
    )
  }

  return (
    <WorkspaceLayout
      hideHeader
      toolbar={<ReportCompactBar params={activeParams ?? params} onOpenModal={() => setShowFilter(true)} actions={tools} />}
    >
      <div className="space-y-4">
        <div className="no-print">
          {showFilter && <ReportParameterModal open={showFilter} onClose={() => setShowFilter(false)} params={params} onChange={(p) => setParams((prev) => ({ ...prev, ...p }))} onSubmit={handleSubmit} isLoading={isLoading} />}

          <p className="mt-2 text-[11px] text-[#94a3b8]">
            Pendapatan dihitung dari uang yang benar-benar diterima, bukan dari faktur. Pembayaran di muka untuk faktur bulan
            berikutnya dan uang muka ditampilkan terpisah dan tidak masuk subtotal utama. PPN dipisah karena hanya titipan.
          </p>

          <div className="mt-2 inline-flex overflow-hidden rounded-md border border-[#cbd5e1]" role="group" aria-label="Pisahkan per">
            {([['month', 'Per bulan'], ['department', 'Per departemen']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setSplit(value)}
                aria-pressed={split === value}
                className={`px-3 py-1 text-[12px] ${split === value ? 'bg-[#1e293b] text-white' : 'bg-white text-[#334155] hover:bg-[#f1f5f9]'}`}
              >
                {label}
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

        {!isLoading && !isError && report && !report.no_cash_accounts && (
          <ReportPrintDocument title="Pendapatan Basis Kas" paramLabel={paramLabel} filterSummary={filterSummary}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[12px]">
                <thead>
                  <tr className="report-print-avoid-break border-b border-[#cbd5e1]">
                    <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Uraian</th>
                    {columns.map((c) => <th key={c.key} className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">{c.label}</th>)}
                    <th className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {CORE_ROWS.map((k) => renderRow(rowByKey(k), { indent: true }))}
                  {renderRow(report.income_without_advance, { strong: true })}
                  <tr><td colSpan={columns.length + 2} className="pt-3 text-[11px] text-[#64748b]">Diterima di muka, tidak dihitung sebagai pendapatan bulan ini:</td></tr>
                  {ADVANCE_ROWS.map((k) => renderRow(rowByKey(k), { indent: true }))}
                  {renderRow(report.income_with_advance, { strong: true })}
                  <tr><td colSpan={columns.length + 2} className="pt-3 text-[11px] text-[#64748b]">Catatan (tidak termasuk di atas):</td></tr>
                  {renderRow(rowByKey('receipt_tax'), { muted: true, indent: true })}
                  {report.rows.every((r) => r.total === 0) && (
                    <tr><td colSpan={columns.length + 2} className="py-8 text-center text-[#94a3b8]">Tidak ada uang masuk pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
