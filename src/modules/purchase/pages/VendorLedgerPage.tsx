import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { toExcelNumber, type XlsxCell } from '@/lib/exportXlsx'
import { toDateInputValue } from '@/components/shared/filter/dateRangeUtils'
import { PeriodFilter } from '@/components/shared/report/PeriodFilter'
import { periodLabel } from '@/components/shared/report/periodLabel'
import { HistoryMoney, HistoryOpeningRow, HistorySummaryCards } from '@/components/shared/report/HistoryParts'
import { balanceText, paymentState } from '@/components/shared/report/historyFormat'
import { ReportPrintToolbar } from '@/modules/reports/components/ReportPrintToolbar'
import { ReportPrintDocument } from '@/modules/reports/components/ReportPrintDocument'
import { ReportExportButton } from '@/modules/reports/components/ReportExportButton'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { useVendorBillHistory, useVendorLedger } from '../hooks/useApData'
import type { ApLedgerEntry } from '../types/ap.types'

const TYPE_LABELS: Record<ApLedgerEntry['type'], string> = {
  bill: 'Faktur Pembelian',
  payment: 'Pembayaran',
  deposit_allocation: 'Uang Muka Dipakai',
  return: 'Retur Pembelian',
  journal_bill: 'Utang dari Jurnal',
  journal_settlement: 'Dikurangi lewat Jurnal',
  other: 'Lainnya',
}

const PAYMENT_TYPES: ApLedgerEntry['type'][] = ['payment', 'deposit_allocation', 'journal_settlement']

type ViewMode = 'bill' | 'date'

const TH = 'px-3 py-2 text-[11px] font-bold uppercase text-[#64748b]'

/**
 * Riwayat utang satu pemasok. Tampilan "Per Faktur": setiap faktur pembelian dengan pembayaran,
 * uang muka, dan returnya sendiri. Tampilan "Urut Tanggal": semua mutasi dengan saldo berjalan.
 */
export default function VendorLedgerPage() {
  const { vendorId: paramVendorId } = useParams()
  const [vendorId, setVendorId] = useState<number | undefined>(paramVendorId ? Number(paramVendorId) : undefined)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [view, setView] = useState<ViewMode>('bill')
  const [unpaidOnly, setUnpaidOnly] = useState(false)

  const params = { date_from: dateFrom || undefined, date_to: dateTo || undefined }
  const history = useVendorBillHistory(view === 'bill' ? vendorId : undefined, params)
  const ledger = useVendorLedger(view === 'date' ? vendorId : undefined, params)
  const isLoading = view === 'bill' ? history.isLoading : ledger.isLoading

  const today = toDateInputValue(new Date())
  const historyData = history.data?.data
  const billRows = (historyData?.bills ?? []).filter((row) => !unpaidOnly || row.closing_balance > 0)
  const entries = ledger.data?.data.entries ?? []
  const opening = ledger.data?.data.opening_balance ?? 0
  const vendorName = historyData?.vendor_name ?? entries.find((entry) => entry.vendor_name)?.vendor_name ?? ''
  const hasRows = view === 'bill' ? billRows.length > 0 : entries.length > 0 || opening !== 0
  const showOpening = !!dateFrom

  const slug = (vendorName || String(vendorId ?? '')).toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const excelHeaders = view === 'bill'
    ? ['Faktur', 'Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Sisa Faktur']
    : ['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Saldo']
  const excelRows = (): XlsxCell[][] => {
    if (view === 'bill') {
      return billRows.flatMap((row) => [
        ...(showOpening && row.opening_balance !== 0
          ? [[row.bill_number ?? '-', formatDate(dateFrom), 'Saldo awal', '', '', null, null, toExcelNumber(row.opening_balance)]]
          : []),
        ...row.movements.map((entry) => [
          row.bill_number ?? '-',
          formatDate(entry.date),
          TYPE_LABELS[entry.type],
          entry.number,
          entry.description,
          toExcelNumber(entry.credit),
          toExcelNumber(entry.debit),
          toExcelNumber(entry.running_balance),
        ]),
      ])
    }
    return [
      ...(showOpening ? [[formatDate(dateFrom), 'Saldo awal', '', '', null, null, toExcelNumber(opening)]] : []),
      ...entries.map((entry) => [
        formatDate(entry.date),
        TYPE_LABELS[entry.type],
        entry.number,
        entry.description,
        toExcelNumber(entry.credit),
        toExcelNumber(entry.debit),
        toExcelNumber(entry.running_balance),
      ]),
    ]
  }

  const tools = vendorId && hasRows ? (
    <ReportPrintToolbar
      extra={
        <ReportExportButton
          filename={`riwayat-utang-${view === 'bill' ? 'per-faktur-' : ''}${slug}`}
          sheetName={view === 'bill' ? 'Per Faktur' : 'Urut Tanggal'}
          headers={excelHeaders}
          rows={excelRows}
          formats={view === 'bill'
            ? ['text', 'text', 'text', 'text', 'text', 'currency', 'currency', 'currency']
            : ['text', 'text', 'text', 'text', 'currency', 'currency', 'currency']}
        />
      }
    />
  ) : null

  const sum = (pick: (row: (typeof billRows)[number]) => number) => billRows.reduce((total, row) => total + pick(row), 0)
  const datePayments = entries.filter((entry) => PAYMENT_TYPES.includes(entry.type))
  const dateBills = entries.filter((entry) => (entry.type === 'bill' || entry.type === 'journal_bill'))
  const lastBalance = entries.length > 0 ? entries[entries.length - 1].running_balance : opening

  const summaryItems = view === 'bill'
    ? [
      { label: 'Jumlah faktur', value: String(billRows.length) },
      ...(showOpening ? [{ label: 'Saldo awal', value: balanceText(sum((row) => row.opening_balance)) }] : [{ label: 'Total faktur', value: formatCurrency(sum((row) => row.billed_amount)) }]),
      { label: 'Dibayar', value: `${sum((row) => row.payment_count)} kali` },
      { label: 'Total dibayar', value: formatCurrency(sum((row) => row.paid_amount)) },
      { label: 'Retur', value: formatCurrency(sum((row) => row.returned_amount)) },
      { label: 'Sisa utang', value: balanceText(sum((row) => row.closing_balance)), strong: true },
    ]
    : [
      ...(showOpening ? [{ label: 'Saldo awal', value: balanceText(opening) }] : []),
      { label: 'Faktur baru', value: `${formatCurrency(dateBills.reduce((total, entry) => total + entry.credit, 0))} (${dateBills.length})` },
      { label: 'Dibayar', value: `${datePayments.length} kali` },
      { label: 'Total dibayar', value: formatCurrency(datePayments.reduce((total, entry) => total + entry.debit, 0)) },
      { label: 'Retur', value: formatCurrency(entries.filter((entry) => entry.type === 'return').reduce((total, entry) => total + entry.debit, 0)) },
      { label: 'Saldo utang', value: balanceText(lastBalance), strong: true },
    ]

  const emptyText = view === 'bill' && unpaidOnly && (historyData?.totals.bill_count ?? 0) > 0
    ? 'Semua faktur pada periode ini sudah lunas.'
    : 'Tidak ada transaksi pada periode ini.'

  return (
    <WorkspaceLayout
      title="Riwayat Utang per Pemasok"
      breadcrumb={[{ label: 'Pembelian' }, { label: 'Utang' }, { label: 'Riwayat Utang per Pemasok' }]}
    >
      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Pemasok</Label>
          <SearchableSelect cacheKey="contact"
            value={vendorId ?? null}
            onChange={(v) => setVendorId(v ?? undefined)}
            onSearch={(q) => kontakApi.search(q, 'supplier')}
            placeholder="Pilih pemasok..."
            selectedOptions={vendorId && vendorName ? [{ value: vendorId, label: vendorName }] : []}
          />
        </div>
        <PeriodFilter from={dateFrom} to={dateTo} onChange={({ from, to }) => { setDateFrom(from); setDateTo(to) }} />
        {tools && <div className="ml-auto">{tools}</div>}
      </div>

      <div className="no-print mb-3 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-md border border-[#d9e2e5] bg-white p-0.5" role="group" aria-label="Tampilan">
          {([['bill', 'Per Faktur'], ['date', 'Urut Tanggal']] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
              className={cn('rounded px-3 py-1.5 text-[12px] font-semibold', view === mode ? 'bg-[#1F4E5F] text-white' : 'text-[#64748b] hover:bg-[#f1f5f9]')}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'bill' && (
          <label className="flex items-center gap-2 text-[12px] text-[#475569]">
            <input type="checkbox" checked={unpaidOnly} onChange={(e) => setUnpaidOnly(e.target.checked)} />
            Hanya yang belum lunas
          </label>
        )}
      </div>

      {!vendorId ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">
          Pilih pemasok untuk melihat riwayat utangnya.
        </div>
      ) : (
        <ReportPrintDocument
          title={view === 'bill' ? 'Riwayat Utang per Pemasok — Per Faktur' : 'Riwayat Utang per Pemasok'}
          paramLabel={`${vendorName || `Pemasok #${vendorId}`} · ${periodLabel(dateFrom, dateTo)}${view === 'bill' && unpaidOnly ? ' · belum lunas' : ''}`}
        >
          {hasRows && <HistorySummaryCards items={summaryItems} />}

          {isLoading ? (
            <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">Memuat data...</div>
          ) : !hasRows ? (
            <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">{emptyText}</div>
          ) : view === 'bill' ? (
            <div className="flex flex-col gap-3">
              {billRows.map((row) => {
                const state = paymentState(row.closing_balance, row.grand_total, row.due_date, today)
                return (
                  <section key={row.bill_id ?? 'none'} className="report-print-avoid-break overflow-hidden rounded-lg border border-[#d9e2e5] bg-white">
                    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                      <div>
                        <p className="text-[13px] font-bold text-[#24323a]">
                          {row.bill_number ?? 'Tanpa faktur'}
                          <span className={cn('ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold', state.className)}>{state.label}</span>
                        </p>
                        <p className="text-[11px] text-[#64748b]">
                          {row.bill_date ? `Tanggal ${formatDate(row.bill_date)}` : ''}
                          {row.due_date ? ` · jatuh tempo ${formatDate(row.due_date)}` : ''}
                          {` · nilai ${formatCurrency(row.grand_total)}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase text-[#64748b]">Sisa</p>
                        <p className={cn('text-[14px] font-bold tabular-nums', row.closing_balance > 0 ? 'text-[#991B1B]' : 'text-[#065F46]')}>{balanceText(row.closing_balance)}</p>
                      </div>
                    </header>
                    <div className="overflow-x-auto">
                      <table className="min-w-full border-collapse text-[13px]">
                        <thead>
                          <tr className="bg-[#eeeeee]">
                            <th className={cn(TH, 'text-left')}>Tanggal</th>
                            <th className={cn(TH, 'text-left')}>Jenis</th>
                            <th className={cn(TH, 'text-left')}>Nomor</th>
                            <th className={cn(TH, 'hidden text-left sm:table-cell')}>Keterangan</th>
                            <th className={cn(TH, 'text-right')}>Bertambah</th>
                            <th className={cn(TH, 'text-right')}>Berkurang</th>
                            <th className={cn(TH, 'text-right')}>Sisa</th>
                          </tr>
                        </thead>
                        <tbody>
                          {showOpening && row.opening_balance !== 0 && <HistoryOpeningRow dateFrom={dateFrom} balance={row.opening_balance} colSpan={5} responsiveDescription />}
                          {row.movements.length === 0 ? (
                            <tr><td colSpan={7} className="px-3 py-2.5 text-[12px] text-[#94a3b8]">Belum ada pembayaran pada periode ini.</td></tr>
                          ) : row.movements.map((entry) => (
                            <tr key={entry.id} className="border-b border-[#f1f5f9] last:border-b-0">
                              <td className="whitespace-nowrap px-3 py-2 text-[#64748b]">{formatDate(entry.date)}</td>
                              <td className="px-3 py-2 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                              <td className="whitespace-nowrap px-3 py-2 font-medium text-[#24323a]">{entry.number}</td>
                              <td className="hidden px-3 py-2 text-[#64748b] sm:table-cell">{entry.description}</td>
                              <td className="px-3 py-2 text-right tabular-nums"><HistoryMoney value={entry.credit} /></td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#065F46]"><HistoryMoney value={entry.debit} /></td>
                              <td className="px-3 py-2 text-right font-medium tabular-nums text-[#24323a]">{balanceText(entry.running_balance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <footer className="border-t border-[#e2e8f0] px-3 py-1.5 text-[11px] text-[#64748b]">
                      Dibayar {row.payment_count} kali{row.payment_count > 0 ? `, total ${formatCurrency(row.paid_amount)}` : ''}
                      {row.last_payment_date ? ` · terakhir ${formatDate(row.last_payment_date)}` : ''}
                      {row.returned_amount > 0 ? ` · retur ${formatCurrency(row.returned_amount)}` : ''}
                    </footer>
                  </section>
                )
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#d9e2e5] bg-white">
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#eeeeee]">
                      <th className={cn(TH, 'text-left')}>Tanggal</th>
                      <th className={cn(TH, 'text-left')}>Jenis</th>
                      <th className={cn(TH, 'text-left')}>Nomor</th>
                      <th className={cn(TH, 'text-left')}>Keterangan</th>
                      <th className={cn(TH, 'text-right')}>Bertambah</th>
                      <th className={cn(TH, 'text-right')}>Berkurang</th>
                      <th className={cn(TH, 'text-right')}>Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showOpening && <HistoryOpeningRow dateFrom={dateFrom} balance={opening} colSpan={5} />}
                    {entries.map((entry) => (
                      <tr key={entry.id} className="report-print-avoid-break border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fbfc]">
                        <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">{formatDate(entry.date)}</td>
                        <td className="px-3 py-2.5 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[#24323a]">{entry.number}</td>
                        <td className="px-3 py-2.5 text-[#64748b]">{entry.description}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums"><HistoryMoney value={entry.credit} /></td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[#065F46]"><HistoryMoney value={entry.debit} /></td>
                        <td className={cn('px-3 py-2.5 text-right tabular-nums font-medium', entry.running_balance < 0 ? 'text-[#991B1B]' : 'text-[#24323a]')}>
                          {balanceText(entry.running_balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </ReportPrintDocument>
      )}
    </WorkspaceLayout>
  )
}
