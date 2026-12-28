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
import type { InvoicePeriodRow, InvoicePeriodSummary, InvoicePeriodType } from '../types/reports.types'

const today = todayInputValue()
const firstOfMonth = today.slice(0, 8) + '01'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-')
  const idx = Number(m) - 1
  return MONTHS[idx] ? `${MONTHS[idx]} ${y}` : ym
}

/** Kata-kata laporan untuk sisi penjualan dan pembelian. */
const WORDS: Record<InvoicePeriodType, { title: string; money: string; party: string; doc: string; old: string }> = {
  sales: { title: 'Uang Masuk per Periode Faktur', money: 'Uang masuk', party: 'Pelanggan', doc: 'Faktur', old: 'piutang bulan-bulan sebelumnya' },
  purchase: { title: 'Pembayaran per Periode Tagihan', money: 'Uang keluar', party: 'Pemasok', doc: 'Tagihan', old: 'utang bulan-bulan sebelumnya' },
}

function describe(row: InvoicePeriodRow, doc: string): string {
  switch (row.kind) {
    case 'deposit_allocated': return `Uang muka, dipakai untuk ${doc.toLowerCase()} ini`
    case 'deposit_unallocated': return 'Uang muka, belum dialokasikan'
    case 'deposit_refunded': return 'Uang muka, sudah dikembalikan'
    default:
      if (row.timing === 'earlier') return `${doc} bulan sebelumnya`
      if (row.timing === 'later') return `${doc} bulan berikutnya (di muka)`
      return `${doc} bulan yang sama`
  }
}

export default function CashByInvoicePeriodReportPage() {
  const { params, setParams, activeParams, setActiveParams, showFilter, setShowFilter } = useReportParams({ start_date: firstOfMonth, end_date: today })
  const filterSummary = useReportFilterSummary(activeParams)
  const [type, setType] = useState<InvoicePeriodType>('sales')
  const w = WORDS[type]

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'cash-flow-invoice-period', type, activeParams],
    queryFn: () => reportsApi.cashByInvoicePeriod(type, activeParams!),
    enabled: !!activeParams,
  })
  const report = data?.data
  const summary = report?.summary
  const months = report?.months ?? []
  const rows = report?.rows ?? []
  const handleSubmit = () => { setActiveParams({ ...params }); setShowFilter(false) }
  const paramLabel = `${activeParams?.start_date ? formatDate(activeParams.start_date) : '-'} — ${activeParams?.end_date ? formatDate(activeParams.end_date) : '-'}`

  const columns: { key: keyof InvoicePeriodSummary; label: string }[] = [
    { key: 'invoice_same_month', label: `${w.doc} bulan yang sama` },
    { key: 'invoice_earlier', label: `${w.doc} bulan sebelumnya` },
    { key: 'invoice_later', label: `${w.doc} bulan berikutnya` },
    { key: 'deposit_allocated', label: 'Uang muka dipakai' },
    { key: 'deposit_unallocated', label: 'Uang muka belum dialokasikan' },
    { key: 'deposit_refunded', label: 'Uang muka dikembalikan' },
  ]
  // Kolom dikembalikan disembunyikan bila tidak ada isinya sama sekali.
  const visibleColumns = columns.filter((c) => c.key !== 'deposit_refunded' || (summary?.deposit_refunded ?? 0) > 0)
  const cell = (n: number) => (n ? formatCurrency(n) : '-')

  const tools = !isLoading && !isError && report && summary ? (
    <ReportPrintToolbar
      extra={rows.length > 0 && (
        <ReportExportButton
          filename={`${type === 'sales' ? 'uang-masuk' : 'pembayaran'}-per-periode-${activeParams?.start_date ?? ''}-${activeParams?.end_date ?? ''}`}
          sheetName={w.title.slice(0, 31)}
          headers={['Tanggal', 'Dokumen', w.party, w.doc, `Tanggal ${w.doc}`, 'Keterangan', 'Jumlah']}
          rows={() => rows.map((r) => [r.payment_date, r.document_number, r.party_name, r.invoice_number ?? '-', r.invoice_date ?? '', describe(r, w.doc), toExcelNumber(r.amount)])}
          formats={['date', 'text', 'text', 'text', 'date', 'text', 'currency']}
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
            {w.money} pada periode ini dipecah menurut tanggal {w.doc.toLowerCase()} yang dibayar: {w.doc.toLowerCase()} bulan yang sama,
            {' '}{w.old}, {w.doc.toLowerCase()} bulan berikutnya (dibayar di muka), dan uang muka.
          </p>

          <div className="mt-2 inline-flex overflow-hidden rounded-md border border-[#cbd5e1]" role="group" aria-label="Jenis">
            {(['sales', 'purchase'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={`px-3 py-1 text-[12px] ${type === t ? 'bg-[#1e293b] text-white' : 'bg-white text-[#334155] hover:bg-[#f1f5f9]'}`}
              >
                {t === 'sales' ? 'Penjualan (dari pelanggan)' : 'Pembelian (ke pemasok)'}
              </button>
            ))}
          </div>
        </div>

        {isLoading && <div className="no-print flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat laporan...</div>}
        {isError && <div className="no-print"><ReportError onRetry={() => refetch()} /></div>}

        {!isLoading && !isError && report && summary && (
          <ReportPrintDocument title={w.title} paramLabel={paramLabel} filterSummary={filterSummary}>
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <div className="rounded-lg border border-[#e2e8f0] bg-white p-3">
                  <div className="text-[11px] text-[#64748b]">Total {w.money.toLowerCase()}</div>
                  <div className="text-[15px] font-bold tabular-nums text-[#1e293b]">{formatCurrency(summary.total)}</div>
                </div>
                {visibleColumns.map((c) => (
                  <div key={c.key} className="rounded-lg border border-[#e2e8f0] bg-white p-3">
                    <div className="text-[11px] text-[#64748b]">{c.label}</div>
                    <div className="text-[15px] font-bold tabular-nums text-[#1e293b]">{formatCurrency(summary[c.key])}</div>
                  </div>
                ))}
              </div>

              {/* Tanpa overflow-x-auto: ReportPrintDocument mengukur lebar isi untuk mengecilkannya agar muat di kertas. */}
              <div>
                <table className="w-full min-w-[720px] text-[12px]">
                  <thead>
                    <tr className="report-print-avoid-break border-b border-[#cbd5e1]">
                      <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Bulan diterima</th>
                      <th className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">Total</th>
                      {visibleColumns.map((c) => (
                        <th key={c.key} className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <Fragment key={m.month}>
                        <tr className="report-print-avoid-break bg-[#f8fafc]">
                          <td className="px-2 py-1 font-bold text-[#334155]">{monthLabel(m.month)}</td>
                          <td className="px-2 py-1 text-right font-bold tabular-nums text-[#1e293b]">{formatCurrency(m.total)}</td>
                          {visibleColumns.map((c) => (
                            <td key={c.key} className="px-2 py-1 text-right tabular-nums text-[#334155]">{cell(m[c.key])}</td>
                          ))}
                        </tr>
                        {m.by_invoice_month.map((b) => (
                          <tr key={`${m.month}-${b.invoice_month}`} className="text-[#475569]">
                            <td className="px-2 py-0.5 pl-6">untuk {w.doc.toLowerCase()} {monthLabel(b.invoice_month)}{b.deposit_amount > 0 && b.invoice_amount === 0 ? ' (lewat uang muka)' : ''}</td>
                            <td className="px-2 py-0.5 text-right tabular-nums">{formatCurrency(b.invoice_amount + b.deposit_amount)}</td>
                            <td colSpan={visibleColumns.length} className="px-2 py-0.5 text-right text-[11px] text-[#94a3b8]">
                              {b.invoice_amount > 0 && `dibayar langsung ${formatCurrency(b.invoice_amount)}`}
                              {b.invoice_amount > 0 && b.deposit_amount > 0 && ' · '}
                              {b.deposit_amount > 0 && `dari uang muka ${formatCurrency(b.deposit_amount)}`}
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                    {months.length === 0 && (
                      <tr><td colSpan={visibleColumns.length + 2} className="py-8 text-center text-[#94a3b8]">Tidak ada {w.money.toLowerCase()} pada periode ini.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {rows.length > 0 && (
                <div>
                  <h3 className="mb-1 text-[12px] font-bold uppercase tracking-wide text-[#334155]">Rincian</h3>
                  <table className="w-full min-w-[720px] text-[12px]">
                    <thead>
                      <tr className="report-print-avoid-break border-b border-[#cbd5e1]">
                        <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Tanggal</th>
                        <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Dokumen</th>
                        <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">{w.party}</th>
                        <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">{w.doc}</th>
                        <th className="px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#334155]">Keterangan</th>
                        <th className="px-2 py-1 text-right text-[11px] font-bold uppercase tracking-wide text-[#334155]">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={`${r.document_type}-${r.document_id}-${r.kind}-${r.invoice_id ?? 'x'}-${i}`} className="report-print-avoid-break border-b border-[#f1f5f9]">
                          <td className="px-2 py-0.5 text-[#334155]">{formatDate(r.payment_date)}</td>
                          <td className="px-2 py-0.5 text-[#334155]">{r.document_number}</td>
                          <td className="px-2 py-0.5 text-[#334155]">{r.party_name}</td>
                          <td className="px-2 py-0.5 text-[#334155]">{r.invoice_number ? `${r.invoice_number} · ${formatDate(r.invoice_date)}` : '-'}</td>
                          <td className="px-2 py-0.5 text-[#64748b]">{describe(r, w.doc)}</td>
                          <td className="px-2 py-0.5 text-right tabular-nums font-medium text-[#1e293b]">{formatCurrency(r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </ReportPrintDocument>
        )}
      </div>
    </WorkspaceLayout>
  )
}
