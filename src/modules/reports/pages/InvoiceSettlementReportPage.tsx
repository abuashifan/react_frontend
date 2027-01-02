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
import type { SettlementTotals } from '../types/reports.types'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

const WORDS = {
  sales: { title: 'Rekap Faktur dan Pelunasan', party: 'Pelanggan', doc: 'Faktur', paidBy: 'Dibayar' },
  purchase: { title: 'Rekap Tagihan dan Pembayaran', party: 'Pemasok', doc: 'Tagihan', paidBy: 'Dibayar' },
} as const

const TH = 'px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]'

/** Faktur/tagihan di periode: berapa dibayar tunai, dari uang muka, diskon pelunasan, retur, dan sisanya. */
export default function InvoiceSettlementReportPage({ type }: { type: 'sales' | 'purchase' }) {
  const w = WORDS[type]
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'invoice-settlement', type, activeParams],
    queryFn: () => reportsApi.invoiceSettlement(type, activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  // Kolom PPh hanya muncul bila ada pelanggan yang memotong, supaya tabelnya tidak melebar percuma.
  const showWithheld = (report?.totals.withheld ?? 0) > 0
  const showJournal = (report?.totals.via_journal ?? 0) > 0
  const parties = report?.parties ?? []
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`
  const toggle = (id: number) => setExpanded((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })
  const cell = (n: number) => (n ? formatCurrency(n) : '-')
  const days = (n: number | null) => (n === null ? '-' : `${n} hari`)

  const totalsCells = (t: SettlementTotals, bold = false) => {
    const cls = `px-2 py-1 text-right tabular-nums ${bold ? 'font-bold' : ''}`
    return (
      <>
        <td className={cls}>{formatCurrency(t.grand_total)}</td>
        <td className={cls}>{cell(t.cash_paid)}</td>
        <td className={cls}>{cell(t.deposit_used)}</td>
        {showJournal && <td className={cls}>{cell(t.via_journal)}</td>}
        <td className={cls}>{cell(t.settlement_discount)}</td>
        {showWithheld && <td className={cls}>{cell(t.withheld)}</td>}
        <td className={cls}>{cell(t.returned)}</td>
        <td className={`${cls} ${t.outstanding > 0 ? 'text-[#b45309]' : ''}`}>{cell(t.outstanding)}</td>
        <td className={`${cls} ${t.overdue > 0 ? 'text-red-600' : ''}`}>{cell(t.overdue)}</td>
        <td className={cls}>{days(t.average_days_to_pay)}</td>
      </>
    )
  }

  const tools = !isLoading && !isError && report ? (
    <ReportPrintToolbar
      extra={parties.length > 0 && (
        <ReportExportButton
          filename={`${type === 'sales' ? 'rekap-faktur-pelunasan' : 'rekap-tagihan-pembayaran'}-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName={w.title.slice(0, 31)}
          headers={[w.party, w.doc, 'Tanggal', 'Jatuh Tempo', `Total ${w.doc}`, 'Tunai/Transfer', 'Uang Muka', ...(showJournal ? ['Lewat Jurnal'] : []), 'Diskon Pelunasan', ...(showWithheld ? ['PPh Dipotong Pelanggan'] : []), 'Retur', 'Sisa', 'Lewat Jatuh Tempo', 'Pelunasan Terakhir', 'Hari Pelunasan']}
          rows={() => parties.flatMap((p) => p.documents.map((d) => [
            p.party_name, d.number, d.date, d.due_date ?? '', toExcelNumber(d.grand_total), toExcelNumber(d.cash_paid), toExcelNumber(d.deposit_used), ...(showJournal ? [toExcelNumber(d.via_journal)] : []),
            toExcelNumber(d.settlement_discount), ...(showWithheld ? [toExcelNumber(d.withheld)] : []), toExcelNumber(d.returned), toExcelNumber(d.outstanding), toExcelNumber(d.overdue), d.last_payment_date ?? '', d.days_to_pay ?? '',
          ]))}
          formats={['text', 'text', 'date', 'date', 'currency', 'currency', 'currency', 'currency', 'currency', 'currency', 'currency', ...(showWithheld ? ['currency' as const] : []), ...(showJournal ? ['currency' as const] : []), 'date', 'text']}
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
            {w.doc} bertanggal di periode ini, dan berapa yang sudah dilunasi sampai hari ini: dibayar tunai atau transfer, dipakai dari uang muka, {showJournal && 'dikurangi lewat jurnal atau kas, '}
            diskon pelunasan (terpisah dari diskon di {w.doc.toLowerCase()}), {showWithheld && 'PPh yang dipotong pelanggan, '}retur, dan sisanya.
          </p>
        </div>

        {isLoading && <div className="no-print flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <div className="no-print"><ReportError onRetry={() => refetch()} /></div>}

        {!isLoading && !isError && report && (
          <ReportPrintDocument title={w.title} paramLabel={`${paramLabel} · pembayaran sampai ${formatDate(report.as_of)}`} filterSummary={filterSummary}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-[12px]">
                <thead>
                  <tr className="report-print-avoid-break border-b border-[#cbd5e1]">
                    <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">{w.party}</th>
                    <th className={TH}>Total {w.doc}</th>
                    <th className={TH}>Tunai/Transfer</th>
                    <th className={TH}>Uang Muka</th>
                    {showJournal && <th className={TH}>Lewat Jurnal</th>}
                    <th className={TH}>Diskon Pelunasan</th>
                    {showWithheld && <th className={TH}>PPh Dipotong</th>}
                    <th className={TH}>Retur</th>
                    <th className={TH}>Sisa</th>
                    <th className={TH}>Lewat Jatuh Tempo</th>
                    <th className={TH}>Rata-rata Lunas</th>
                  </tr>
                </thead>
                <tbody>
                  {parties.map((p) => (
                    <Fragment key={p.party_id}>
                      <tr className="report-print-avoid-break cursor-pointer border-b border-[#f1f5f9] hover:bg-[#f8fafc]" onClick={() => toggle(p.party_id)}>
                        <td className="px-2 py-1 font-semibold text-[#334155]">
                          <span className="no-print mr-1 text-[#94a3b8]">{expanded.has(p.party_id) ? '▾' : '▸'}</span>
                          {p.party_name} <span className="font-normal text-[#94a3b8]">({p.document_count} {w.doc.toLowerCase()})</span>
                        </td>
                        {totalsCells(p, true)}
                      </tr>
                      {expanded.has(p.party_id) && p.documents.map((d) => (
                        <tr key={d.document_id} className="report-print-avoid-break text-[#475569]">
                          <td className="px-2 py-0.5 pl-8">{d.number} <span className="text-[#94a3b8]">· {formatDate(d.date)}{d.due_date ? ` · tempo ${formatDate(d.due_date)}` : ''}</span></td>
                          <td className="px-2 py-0.5 text-right tabular-nums">{formatCurrency(d.grand_total)}</td>
                          <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.cash_paid)}</td>
                          <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.deposit_used)}</td>
                          {showJournal && <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.via_journal)}</td>}
                          <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.settlement_discount)}</td>
                          {showWithheld && <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.withheld)}</td>}
                          <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.returned)}</td>
                          <td className="px-2 py-0.5 text-right tabular-nums">{cell(d.outstanding)}</td>
                          <td className={`px-2 py-0.5 text-right tabular-nums ${d.overdue > 0 ? 'text-red-600' : ''}`}>{cell(d.overdue)}</td>
                          <td className="px-2 py-0.5 text-right tabular-nums">{days(d.days_to_pay)}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                  {parties.length === 0 && (
                    <tr><td colSpan={9 + Number(showWithheld) + Number(showJournal)} className="py-8 text-center text-[#94a3b8]">Tidak ada {w.doc.toLowerCase()} pada periode ini.</td></tr>
                  )}
                </tbody>
                {parties.length > 0 && (
                  <tfoot>
                    <tr className="report-print-avoid-break border-t-2 border-[#cbd5e1] bg-[#f1f5f9]">
                      <td className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#334155]">Total ({report.totals.document_count} {w.doc.toLowerCase()})</td>
                      {totalsCells(report.totals, true)}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
