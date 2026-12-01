import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { toExcelNumber } from '@/lib/exportXlsx'
import { ReportPrintToolbar } from '@/modules/reports/components/ReportPrintToolbar'
import { ReportPrintDocument } from '@/modules/reports/components/ReportPrintDocument'
import { ReportExportButton } from '@/modules/reports/components/ReportExportButton'
import { useCustomerLedger } from '../hooks/useArData'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { CustomerLedgerEntry } from '../types/ar.types'

const TYPE_LABELS: Record<CustomerLedgerEntry['type'], string> = {
  invoice: 'Faktur Penjualan',
  receipt: 'Penerimaan Penjualan',
  return: 'Retur',
  deposit: 'Uang Muka',
  deposit_allocation: 'Uang Muka Dipakai',
}

const PAYMENT_TYPES: CustomerLedgerEntry['type'][] = ['receipt', 'deposit_allocation']

function periodLabel(dateFrom: string, dateTo: string): string {
  if (!dateFrom && !dateTo) return 'Semua tanggal'
  return `${dateFrom ? formatDate(dateFrom) : 'awal'} — ${dateTo ? formatDate(dateTo) : 'sekarang'}`
}

/**
 * Riwayat piutang satu pelanggan: semua faktur, pembayaran (termasuk uang muka yang dipakai),
 * dan retur berurutan tanggal dengan saldo piutang berjalan.
 */
export default function CustomerLedgerPage() {
  const { customerId: paramCustomerId } = useParams()
  const [customerId, setCustomerId] = useState<number | undefined>(paramCustomerId ? Number(paramCustomerId) : undefined)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const { data, isLoading } = useCustomerLedger(customerId, {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  })

  const entries = data?.data ?? []
  const customerName = entries.find((entry) => entry.customer_name)?.customer_name ?? ''
  const lastBalance = entries.length > 0 ? entries[entries.length - 1].running_balance : 0
  const invoices = entries.filter((entry) => entry.type === 'invoice')
  const payments = entries.filter((entry) => PAYMENT_TYPES.includes(entry.type))
  const invoiceTotal = invoices.reduce((sum, entry) => sum + entry.debit, 0)
  const paidTotal = payments.reduce((sum, entry) => sum + entry.credit, 0)
  const returnTotal = entries.filter((entry) => entry.type === 'return').reduce((sum, entry) => sum + entry.credit, 0)

  const tools = customerId && entries.length > 0 ? (
    <ReportPrintToolbar
      extra={
        <ReportExportButton
          filename={`riwayat-piutang-${(customerName || String(customerId)).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
          sheetName="Riwayat Pelanggan"
          headers={['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Saldo']}
          rows={() => entries.map((entry) => [
            formatDate(entry.date),
            TYPE_LABELS[entry.type],
            entry.number,
            entry.description,
            toExcelNumber(entry.debit),
            toExcelNumber(entry.credit),
            toExcelNumber(entry.running_balance),
          ])}
          formats={['text', 'text', 'text', 'text', 'currency', 'currency', 'currency']}
        />
      }
    />
  ) : null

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
        <div>
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Dari</Label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-36 text-[13px]" />
        </div>
        <div>
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Sampai</Label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-36 text-[13px]" />
        </div>
        {tools && <div className="ml-auto">{tools}</div>}
      </div>

      {!customerId ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">
          Pilih pelanggan untuk melihat riwayat piutangnya.
        </div>
      ) : (
        <ReportPrintDocument
          title="Riwayat Piutang per Pelanggan"
          paramLabel={`${customerName || `Pelanggan #${customerId}`} · ${periodLabel(dateFrom, dateTo)}`}
        >
          {entries.length > 0 && (
            <div className="report-print-avoid-break mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: 'Total faktur', value: `${formatCurrency(invoiceTotal)} (${invoices.length})` },
                { label: 'Dibayar', value: `${payments.length} kali` },
                { label: 'Total dibayar', value: formatCurrency(paidTotal) },
                { label: 'Retur', value: formatCurrency(returnTotal) },
                { label: 'Saldo piutang', value: formatCurrency(lastBalance), strong: true },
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
                    <th className="px-3 py-2 text-right text-[11px] font-bold uppercase text-[#64748b]">Bertambah</th>
                    <th className="px-3 py-2 text-right text-[11px] font-bold uppercase text-[#64748b]">Berkurang</th>
                    <th className="px-3 py-2 text-right text-[11px] font-bold uppercase text-[#64748b]">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-[#94a3b8]">Memuat data...</td></tr>
                  ) : entries.length === 0 ? (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-[#94a3b8]">Tidak ada transaksi pada periode ini.</td></tr>
                  ) : (
                    entries.map((entry) => (
                      <tr key={entry.id} className="report-print-avoid-break border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fbfc]">
                        <td className="px-3 py-2.5 text-[#64748b]">{formatDate(entry.date)}</td>
                        <td className="px-3 py-2.5 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                        <td className="px-3 py-2.5 font-medium text-[#24323a]">{entry.number}</td>
                        <td className="px-3 py-2.5 text-[#64748b]">{entry.description}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : <span className="text-[#cbd5e1]">-</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[#065F46]">
                          {entry.credit > 0 ? formatCurrency(entry.credit) : <span className="text-[#cbd5e1]">-</span>}
                        </td>
                        <td className={cn('px-3 py-2.5 text-right tabular-nums font-medium', entry.running_balance < 0 ? 'text-[#991B1B]' : 'text-[#24323a]')}>
                          {formatCurrency(Math.abs(entry.running_balance))}{entry.running_balance < 0 ? ' (lebih bayar)' : ''}
                        </td>
                      </tr>
                    ))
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
