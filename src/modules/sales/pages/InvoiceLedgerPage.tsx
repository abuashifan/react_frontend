import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { toExcelNumber } from '@/lib/exportXlsx'
import { PeriodFilter } from '@/components/shared/report/PeriodFilter'
import { periodLabel } from '@/components/shared/report/periodLabel'
import { ReportPrintToolbar } from '@/modules/reports/components/ReportPrintToolbar'
import { ReportPrintDocument } from '@/modules/reports/components/ReportPrintDocument'
import { ReportExportButton } from '@/modules/reports/components/ReportExportButton'
import { useInvoiceLedger } from '../hooks/useArData'
import { salesInvoiceApi } from '../services/salesInvoiceApi'
import type { InvoiceLedgerEntry } from '../types/ar.types'
import type { SalesInvoice } from '../types/salesInvoice.types'

const TYPE_LABELS: Record<InvoiceLedgerEntry['type'], string> = {
  post: 'Faktur',
  payment: 'Pembayaran',
  return: 'Retur',
  void: 'Void',
  deposit_allocation: 'Uang Muka',
  journal_settlement: 'Dikurangi lewat Jurnal',
}

const PAYMENT_TYPES: InvoiceLedgerEntry['type'][] = ['payment', 'deposit_allocation', 'journal_settlement']

/**
 * Riwayat piutang satu faktur: kapan faktur dibuat, setiap pembayaran (termasuk uang muka
 * yang dipakai) dan retur beserta tanggalnya, dengan sisa tagihan berjalan.
 */
export default function InvoiceLedgerPage() {
  const { invoiceId: paramInvoiceId } = useParams()
  const [invoiceId, setInvoiceId] = useState<number | undefined>(paramInvoiceId ? Number(paramInvoiceId) : undefined)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const { data, isLoading } = useInvoiceLedger(invoiceId, {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  })

  const entries = data?.data ?? []
  const opening = data?.opening_balance ?? 0
  const showOpening = !!dateFrom
  const invoiceNumber = data?.document_number ?? entries.find((entry) => entry.type === 'post')?.number ?? ''
  const customerName = data?.party_name ?? entries.find((entry) => entry.customer_name)?.customer_name ?? ''
  const payments = entries.filter((entry) => PAYMENT_TYPES.includes(entry.type))
  const invoiceTotal = entries.filter((entry) => entry.type === 'post').reduce((sum, entry) => sum + entry.amount, 0)
  const paidTotal = payments.reduce((sum, entry) => sum + Math.abs(entry.amount), 0)
  const returnTotal = entries.filter((entry) => entry.type === 'return').reduce((sum, entry) => sum + Math.abs(entry.amount), 0)
  const balance = entries.length > 0 ? entries[entries.length - 1].running_balance : opening
  const hasRows = entries.length > 0 || opening !== 0

  const searchInvoices = async (query: string) => {
    const res = await salesInvoiceApi.list({ page: 1, per_page: 10, search: query })
    return (res.data as SalesInvoice[]).map((inv) => ({
      value: inv.id,
      label: inv.number,
      sublabel: inv.customer?.name,
    }))
  }

  const tools = invoiceId && hasRows ? (
    <ReportPrintToolbar
      extra={
        <ReportExportButton
          filename={`riwayat-piutang-${invoiceNumber || invoiceId}`}
          sheetName="Riwayat Faktur"
          headers={['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Sisa']}
          rows={() => [
            ...(showOpening ? [[formatDate(dateFrom), 'Saldo awal', '', '', null, null, toExcelNumber(opening)]] : []),
            ...entries.map((entry) => [
            formatDate(entry.date),
            TYPE_LABELS[entry.type],
            entry.number,
            entry.description,
            toExcelNumber(entry.amount > 0 ? entry.amount : 0),
            toExcelNumber(entry.amount < 0 ? Math.abs(entry.amount) : 0),
            toExcelNumber(entry.running_balance),
            ]),
          ]}
          formats={['text', 'text', 'text', 'text', 'currency', 'currency', 'currency']}
        />
      }
    />
  ) : null

  return (
    <WorkspaceLayout
      title="Riwayat Piutang per Faktur"
      breadcrumb={[{ label: 'Penjualan' }, { label: 'Piutang' }, { label: 'Riwayat Piutang per Faktur' }]}
    >
      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Faktur Penjualan</Label>
          <SearchableSelect
            cacheKey="sales-invoice"
            value={invoiceId ?? null}
            onChange={(v) => setInvoiceId(v ?? undefined)}
            onSearch={searchInvoices}
            placeholder="Pilih faktur penjualan..."
            selectedOptions={invoiceId && invoiceNumber ? [{ value: invoiceId, label: invoiceNumber, sublabel: customerName || undefined }] : []}
          />
        </div>
        <PeriodFilter from={dateFrom} to={dateTo} onChange={({ from, to }) => { setDateFrom(from); setDateTo(to) }} />
        {tools && <div className="ml-auto">{tools}</div>}
      </div>

      {!invoiceId ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">
          Pilih faktur penjualan untuk melihat kapan saja faktur itu dibayar.
        </div>
      ) : (
        <ReportPrintDocument
          title="Riwayat Piutang per Faktur"
          paramLabel={`${invoiceNumber}${customerName ? ` · ${customerName}` : ''} · ${periodLabel(dateFrom, dateTo)}`}
        >
          {hasRows && (
            <div className="report-print-avoid-break mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                showOpening
                  ? { label: 'Sisa sebelum periode', value: formatCurrency(opening) }
                  : { label: 'Nilai faktur', value: formatCurrency(invoiceTotal) },
                { label: 'Dibayar', value: `${payments.length} kali` },
                { label: 'Total dibayar', value: formatCurrency(paidTotal) },
                { label: 'Retur', value: formatCurrency(returnTotal) },
                { label: 'Sisa tagihan', value: formatCurrency(balance), strong: true },
              ].map((item) => (
                <div key={item.label} className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">{item.label}</p>
                  <p className={cn('tabular-nums text-[14px]', item.strong ? 'font-bold text-[#991B1B]' : 'font-semibold text-[#24323a]')}>{item.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-hidden rounded-lg border border-[#d9e2e5] bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#eeeeee]">
                    <th className="px-3 py-2 text-left text-[11px] font-bold uppercase text-[#64748b]">Tanggal</th>
                    <th className="px-3 py-2 text-left text-[11px] font-bold uppercase text-[#64748b]">Jenis</th>
                    <th className="px-3 py-2 text-left text-[11px] font-bold uppercase text-[#64748b]">Nomor</th>
                    <th className="px-3 py-2 text-left text-[11px] font-bold uppercase text-[#64748b]">Keterangan</th>
                    <th className="px-3 py-2 text-right text-[11px] font-bold uppercase text-[#64748b]">Jumlah</th>
                    <th className="px-3 py-2 text-right text-[11px] font-bold uppercase text-[#64748b]">Sisa</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={6} className="px-3 py-8 text-center text-[#94a3b8]">Memuat data...</td></tr>
                  ) : !hasRows ? (
                    <tr><td colSpan={6} className="px-3 py-8 text-center text-[#94a3b8]">Tidak ada transaksi pada periode ini.</td></tr>
                  ) : (
                    <>
                    {showOpening && (
                      <tr className="border-b border-[#f1f5f9] bg-[#f8fafc]">
                        <td className="px-3 py-2.5 text-[#64748b]">{formatDate(dateFrom)}</td>
                        <td colSpan={4} className="px-3 py-2.5 text-[12px] font-semibold text-[#64748b]">Saldo awal (sisa sebelum {formatDate(dateFrom)})</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#24323a]">{formatCurrency(opening)}</td>
                      </tr>
                    )}
                    {entries.map((entry) => (
                      <tr key={entry.id} className="report-print-avoid-break border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fbfc]">
                        <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">{formatDate(entry.date)}</td>
                        <td className="px-3 py-2.5 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-medium text-[#24323a]">{entry.number}</td>
                        <td className="px-3 py-2.5 text-[#64748b]">{entry.description}</td>
                        <td className={cn('px-3 py-2.5 text-right tabular-nums font-medium', entry.amount < 0 ? 'text-[#065F46]' : 'text-[#24323a]')}>
                          {entry.amount < 0 ? '−' : ''}{formatCurrency(Math.abs(entry.amount))}
                        </td>
                        <td className={cn('px-3 py-2.5 text-right tabular-nums font-semibold', entry.running_balance > 0 ? 'text-[#991B1B]' : 'text-[#065F46]')}>
                          {formatCurrency(entry.running_balance)}
                        </td>
                      </tr>
                    ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ReportPrintDocument>
      )}
    </WorkspaceLayout>
  )
}
