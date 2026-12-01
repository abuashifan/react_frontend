import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { toExcelNumber, type XlsxCell } from '@/lib/exportXlsx'
import { toDateInputValue } from '@/components/shared/filter/dateRangeUtils'
import { ReportPrintToolbar } from '@/modules/reports/components/ReportPrintToolbar'
import { ReportPrintDocument } from '@/modules/reports/components/ReportPrintDocument'
import { ReportExportButton } from '@/modules/reports/components/ReportExportButton'
import { useCustomerInvoiceHistory, useCustomerLedger } from '../hooks/useArData'
import { ArPeriodFilter } from '../components/ArPeriodFilter'
import { arPeriodLabel } from '../components/arPeriod'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { ArInvoiceHistoryRow, CustomerLedgerEntry } from '../types/ar.types'

const TYPE_LABELS: Record<CustomerLedgerEntry['type'], string> = {
  invoice: 'Faktur Penjualan',
  receipt: 'Penerimaan Penjualan',
  return: 'Retur',
  deposit: 'Uang Muka',
  deposit_allocation: 'Uang Muka Dipakai',
}

const PAYMENT_TYPES: CustomerLedgerEntry['type'][] = ['receipt', 'deposit_allocation']

type ViewMode = 'invoice' | 'date'

const TH = 'px-3 py-2 text-[11px] font-bold uppercase text-[#64748b]'

function money(value: number) {
  return value > 0 ? formatCurrency(value) : <span className="text-[#cbd5e1]">-</span>
}

function balanceText(value: number) {
  return `${formatCurrency(Math.abs(value))}${value < 0 ? ' (lebih bayar)' : ''}`
}

function invoiceState(row: ArInvoiceHistoryRow, today: string): { label: string; className: string } {
  if (row.closing_balance <= 0) return { label: 'Lunas', className: 'bg-[#dcfce7] text-[#065F46]' }
  if (row.due_date && row.due_date < today) return { label: 'Lewat jatuh tempo', className: 'bg-[#fee2e2] text-[#991B1B]' }
  if (row.closing_balance < row.grand_total) return { label: 'Dibayar sebagian', className: 'bg-[#fef3c7] text-[#92400E]' }
  return { label: 'Belum dibayar', className: 'bg-[#e2e8f0] text-[#334155]' }
}

function SummaryCards({ items }: { items: { label: string; value: string; strong?: boolean }[] }) {
  return (
    <div className={cn('report-print-avoid-break mb-3 grid grid-cols-2 gap-2', items.length > 5 ? 'sm:grid-cols-6' : 'sm:grid-cols-5')}>
      {items.map((item) => (
        <div key={item.label} className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">{item.label}</p>
          <p className={cn('tabular-nums text-[14px]', item.strong ? 'font-bold text-[#991B1B]' : 'font-semibold text-[#24323a]')}>{item.value}</p>
        </div>
      ))}
    </div>
  )
}

function OpeningRow({ dateFrom, balance, colSpan }: { dateFrom: string; balance: number; colSpan: number }) {
  return (
    <tr className="border-b border-[#f1f5f9] bg-[#f8fafc]">
      <td className="px-3 py-2 text-[#64748b]">{formatDate(dateFrom)}</td>
      <td colSpan={colSpan} className="px-3 py-2 text-[12px] font-semibold text-[#64748b]">Saldo awal (sisa sebelum {formatDate(dateFrom)})</td>
      <td className="px-3 py-2 text-right font-medium tabular-nums text-[#24323a]">{balanceText(balance)}</td>
    </tr>
  )
}

/**
 * Riwayat piutang satu pelanggan. Tampilan "Per Faktur": setiap faktur dengan pembayaran,
 * uang muka, dan returnya sendiri. Tampilan "Urut Tanggal": semua mutasi dengan saldo berjalan.
 */
export default function CustomerLedgerPage() {
  const { customerId: paramCustomerId } = useParams()
  const [customerId, setCustomerId] = useState<number | undefined>(paramCustomerId ? Number(paramCustomerId) : undefined)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [view, setView] = useState<ViewMode>('invoice')
  const [unpaidOnly, setUnpaidOnly] = useState(false)

  const params = { date_from: dateFrom || undefined, date_to: dateTo || undefined }
  const history = useCustomerInvoiceHistory(view === 'invoice' ? customerId : undefined, params)
  const ledger = useCustomerLedger(view === 'date' ? customerId : undefined, params)
  const isLoading = view === 'invoice' ? history.isLoading : ledger.isLoading

  const today = toDateInputValue(new Date())
  const historyData = history.data
  const invoiceRows = (historyData?.invoices ?? []).filter((row) => !unpaidOnly || row.closing_balance > 0)
  const entries = ledger.data?.data ?? []
  const opening = ledger.data?.opening_balance ?? 0
  const customerName = historyData?.customer_name ?? entries.find((entry) => entry.customer_name)?.customer_name ?? ''
  const hasRows = view === 'invoice' ? invoiceRows.length > 0 : entries.length > 0 || opening !== 0
  const showOpening = !!dateFrom

  const slug = (customerName || String(customerId ?? '')).toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const excelHeaders = view === 'invoice'
    ? ['Faktur', 'Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Sisa Faktur']
    : ['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Saldo']
  const excelRows = (): XlsxCell[][] => {
    if (view === 'invoice') {
      return invoiceRows.flatMap((row) => [
        ...(showOpening && row.opening_balance !== 0
          ? [[row.invoice_number ?? '-', formatDate(dateFrom), 'Saldo awal', '', '', null, null, toExcelNumber(row.opening_balance)]]
          : []),
        ...row.movements.map((entry) => [
          row.invoice_number ?? '-',
          formatDate(entry.date),
          TYPE_LABELS[entry.type],
          entry.number,
          entry.description,
          toExcelNumber(entry.debit),
          toExcelNumber(entry.credit),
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
        toExcelNumber(entry.debit),
        toExcelNumber(entry.credit),
        toExcelNumber(entry.running_balance),
      ]),
    ]
  }

  const tools = customerId && hasRows ? (
    <ReportPrintToolbar
      extra={
        <ReportExportButton
          filename={`riwayat-piutang-${view === 'invoice' ? 'per-faktur-' : ''}${slug}`}
          sheetName={view === 'invoice' ? 'Per Faktur' : 'Urut Tanggal'}
          headers={excelHeaders}
          rows={excelRows}
          formats={view === 'invoice'
            ? ['text', 'text', 'text', 'text', 'text', 'currency', 'currency', 'currency']
            : ['text', 'text', 'text', 'text', 'currency', 'currency', 'currency']}
        />
      }
    />
  ) : null

  const totals = historyData?.totals
  const visibleTotals = {
    count: invoiceRows.length,
    paymentCount: invoiceRows.reduce((sum, row) => sum + row.payment_count, 0),
    paid: invoiceRows.reduce((sum, row) => sum + row.paid_amount, 0),
    returned: invoiceRows.reduce((sum, row) => sum + row.returned_amount, 0),
    opening: invoiceRows.reduce((sum, row) => sum + row.opening_balance, 0),
    closing: invoiceRows.reduce((sum, row) => sum + row.closing_balance, 0),
    invoiced: invoiceRows.reduce((sum, row) => sum + row.invoiced_amount, 0),
  }
  const datePayments = entries.filter((entry) => PAYMENT_TYPES.includes(entry.type))
  const dateInvoices = entries.filter((entry) => entry.type === 'invoice')
  const lastBalance = entries.length > 0 ? entries[entries.length - 1].running_balance : opening

  const summaryItems = view === 'invoice'
    ? [
      { label: 'Jumlah faktur', value: String(visibleTotals.count) },
      ...(showOpening ? [{ label: 'Saldo awal', value: balanceText(visibleTotals.opening) }] : []),
      ...(!showOpening ? [{ label: 'Total faktur', value: formatCurrency(visibleTotals.invoiced) }] : []),
      { label: 'Dibayar', value: `${visibleTotals.paymentCount} kali` },
      { label: 'Total dibayar', value: formatCurrency(visibleTotals.paid) },
      { label: 'Retur', value: formatCurrency(visibleTotals.returned) },
      { label: 'Sisa piutang', value: balanceText(visibleTotals.closing), strong: true },
    ]
    : [
      ...(showOpening ? [{ label: 'Saldo awal', value: balanceText(opening) }] : []),
      { label: 'Faktur baru', value: `${formatCurrency(dateInvoices.reduce((sum, entry) => sum + entry.debit, 0))} (${dateInvoices.length})` },
      { label: 'Dibayar', value: `${datePayments.length} kali` },
      { label: 'Total dibayar', value: formatCurrency(datePayments.reduce((sum, entry) => sum + entry.credit, 0)) },
      { label: 'Retur', value: formatCurrency(entries.filter((entry) => entry.type === 'return').reduce((sum, entry) => sum + entry.credit, 0)) },
      { label: 'Saldo piutang', value: balanceText(lastBalance), strong: true },
    ]

  const emptyText = view === 'invoice' && unpaidOnly && (totals?.invoice_count ?? 0) > 0
    ? 'Semua faktur pada periode ini sudah lunas.'
    : 'Tidak ada transaksi pada periode ini.'

  return (
    <WorkspaceLayout
      title="Riwayat Piutang per Pelanggan"
      breadcrumb={[{ label: 'Penjualan' }, { label: 'Piutang' }, { label: 'Riwayat Piutang per Pelanggan' }]}
    >
      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Pelanggan</Label>
          <SearchableSelect cacheKey="contact"
            value={customerId ?? null}
            onChange={(v) => setCustomerId(v ?? undefined)}
            onSearch={(q) => kontakApi.search(q, 'customer')}
            placeholder="Pilih pelanggan..."
            selectedOptions={customerId && customerName ? [{ value: customerId, label: customerName }] : []}
          />
        </div>
        <ArPeriodFilter from={dateFrom} to={dateTo} onChange={({ from, to }) => { setDateFrom(from); setDateTo(to) }} />
        {tools && <div className="ml-auto">{tools}</div>}
      </div>

      <div className="no-print mb-3 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-md border border-[#d9e2e5] bg-white p-0.5" role="group" aria-label="Tampilan">
          {([['invoice', 'Per Faktur'], ['date', 'Urut Tanggal']] as const).map(([mode, label]) => (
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
        {view === 'invoice' && (
          <label className="flex items-center gap-2 text-[12px] text-[#475569]">
            <input type="checkbox" checked={unpaidOnly} onChange={(e) => setUnpaidOnly(e.target.checked)} />
            Hanya yang belum lunas
          </label>
        )}
      </div>

      {!customerId ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">
          Pilih pelanggan untuk melihat riwayat piutangnya.
        </div>
      ) : (
        <ReportPrintDocument
          title={view === 'invoice' ? 'Riwayat Piutang per Pelanggan — Per Faktur' : 'Riwayat Piutang per Pelanggan'}
          paramLabel={`${customerName || `Pelanggan #${customerId}`} · ${arPeriodLabel(dateFrom, dateTo)}${view === 'invoice' && unpaidOnly ? ' · belum lunas' : ''}`}
        >
          {hasRows && <SummaryCards items={summaryItems} />}

          {isLoading ? (
            <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">Memuat data...</div>
          ) : !hasRows ? (
            <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">{emptyText}</div>
          ) : view === 'invoice' ? (
            <div className="flex flex-col gap-3">
              {invoiceRows.map((row) => {
                const state = invoiceState(row, today)
                return (
                  <section key={row.invoice_id ?? 'none'} className="report-print-avoid-break overflow-hidden rounded-lg border border-[#d9e2e5] bg-white">
                    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                      <div>
                        <p className="text-[13px] font-bold text-[#24323a]">
                          {row.invoice_number ?? 'Tanpa faktur'}
                          <span className={cn('ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold', state.className)}>{state.label}</span>
                        </p>
                        <p className="text-[11px] text-[#64748b]">
                          {row.invoice_date ? `Tanggal ${formatDate(row.invoice_date)}` : ''}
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
                            <th className={cn(TH, 'text-left')}>Keterangan</th>
                            <th className={cn(TH, 'text-right')}>Bertambah</th>
                            <th className={cn(TH, 'text-right')}>Berkurang</th>
                            <th className={cn(TH, 'text-right')}>Sisa</th>
                          </tr>
                        </thead>
                        <tbody>
                          {showOpening && row.opening_balance !== 0 && <OpeningRow dateFrom={dateFrom} balance={row.opening_balance} colSpan={5} />}
                          {row.movements.length === 0 ? (
                            <tr><td colSpan={7} className="px-3 py-2.5 text-[12px] text-[#94a3b8]">Belum ada pembayaran pada periode ini.</td></tr>
                          ) : row.movements.map((entry) => (
                            <tr key={entry.id} className="border-b border-[#f1f5f9] last:border-b-0">
                              <td className="whitespace-nowrap px-3 py-2 text-[#64748b]">{formatDate(entry.date)}</td>
                              <td className="px-3 py-2 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                              <td className="px-3 py-2 whitespace-nowrap font-medium text-[#24323a]">{entry.number}</td>
                              <td className="px-3 py-2 text-[#64748b]">{entry.description}</td>
                              <td className="px-3 py-2 text-right tabular-nums">{money(entry.debit)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#065F46]">{money(entry.credit)}</td>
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
                    {showOpening && <OpeningRow dateFrom={dateFrom} balance={opening} colSpan={5} />}
                    {entries.map((entry) => (
                      <tr key={entry.id} className="report-print-avoid-break border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fbfc]">
                        <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">{formatDate(entry.date)}</td>
                        <td className="px-3 py-2.5 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-medium text-[#24323a]">{entry.number}</td>
                        <td className="px-3 py-2.5 text-[#64748b]">{entry.description}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{money(entry.debit)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[#065F46]">{money(entry.credit)}</td>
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
