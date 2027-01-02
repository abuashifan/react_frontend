import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { toExcelNumber } from '@/lib/exportXlsx'
import { PeriodFilter } from '@/components/shared/report/PeriodFilter'
import { periodLabel } from '@/components/shared/report/periodLabel'
import { HistorySummaryCards } from '@/components/shared/report/HistoryParts'
import { ReportPrintToolbar } from '@/modules/reports/components/ReportPrintToolbar'
import { ReportPrintDocument } from '@/modules/reports/components/ReportPrintDocument'
import { ReportExportButton } from '@/modules/reports/components/ReportExportButton'
import { useBillLedger } from '../hooks/useApData'
import { vendorBillApi } from '../services/vendorBillApi'
import type { ApLedgerEntry } from '../types/ap.types'

const TYPE_LABELS: Record<ApLedgerEntry['type'], string> = {
  bill: 'Faktur',
  payment: 'Pembayaran',
  deposit_allocation: 'Uang Muka',
  return: 'Retur',
  journal_bill: 'Utang dari Jurnal',
  journal_settlement: 'Dikurangi lewat Jurnal',
  other: 'Lainnya',
}

const PAYMENT_TYPES: ApLedgerEntry['type'][] = ['payment', 'deposit_allocation', 'journal_settlement']

/** Jumlah bertanda: faktur menambah utang (+), pembayaran/uang muka/retur menguranginya (−). */
function signedAmount(entry: ApLedgerEntry): number {
  return entry.credit - entry.debit
}

/**
 * Riwayat utang satu faktur pembelian: kapan faktur dibuat, setiap pembayaran (termasuk uang muka
 * yang dipakai) dan retur beserta tanggalnya, dengan sisa utang berjalan.
 */
export default function BillLedgerPage() {
  const { billId: paramBillId } = useParams()
  const [billId, setBillId] = useState<number | undefined>(paramBillId ? Number(paramBillId) : undefined)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const { data, isLoading } = useBillLedger(billId, {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  })

  const entries = data?.data.entries ?? []
  const opening = data?.data.opening_balance ?? 0
  const showOpening = !!dateFrom
  const billNumber = data?.data.bill_number ?? entries.find((entry) => (entry.type === 'bill' || entry.type === 'journal_bill'))?.number ?? ''
  const vendorName = data?.data.vendor_name ?? entries.find((entry) => entry.vendor_name)?.vendor_name ?? ''
  const payments = entries.filter((entry) => PAYMENT_TYPES.includes(entry.type))
  const billTotal = entries.filter((entry) => (entry.type === 'bill' || entry.type === 'journal_bill')).reduce((sum, entry) => sum + entry.credit, 0)
  const paidTotal = payments.reduce((sum, entry) => sum + entry.debit, 0)
  const returnTotal = entries.filter((entry) => entry.type === 'return').reduce((sum, entry) => sum + entry.debit, 0)
  const balance = entries.length > 0 ? entries[entries.length - 1].running_balance : opening
  const hasRows = entries.length > 0 || opening !== 0

  const searchBills = async (query: string) => {
    const res = await vendorBillApi.list({ page: 1, per_page: 10, search: query })
    return res.data.map((bill) => ({ value: bill.id, label: bill.bill_number, sublabel: bill.vendor?.name }))
  }

  const tools = billId && hasRows ? (
    <ReportPrintToolbar
      extra={
        <ReportExportButton
          filename={`riwayat-utang-${billNumber || billId}`}
          sheetName="Riwayat Faktur"
          headers={['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Bertambah', 'Berkurang', 'Sisa']}
          rows={() => [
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
          ]}
          formats={['text', 'text', 'text', 'text', 'currency', 'currency', 'currency']}
        />
      }
    />
  ) : null

  return (
    <WorkspaceLayout
      title="Riwayat Utang per Faktur"
      breadcrumb={[{ label: 'Pembelian' }, { label: 'Utang' }, { label: 'Riwayat Utang per Faktur' }]}
    >
      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Faktur Pembelian</Label>
          <SearchableSelect
            cacheKey="vendor-bill"
            value={billId ?? null}
            onChange={(v) => setBillId(v ?? undefined)}
            onSearch={searchBills}
            placeholder="Pilih faktur pembelian..."
            selectedOptions={billId && billNumber ? [{ value: billId, label: billNumber, sublabel: vendorName || undefined }] : []}
          />
        </div>
        <PeriodFilter from={dateFrom} to={dateTo} onChange={({ from, to }) => { setDateFrom(from); setDateTo(to) }} />
        {tools && <div className="ml-auto">{tools}</div>}
      </div>

      {!billId ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-8 text-center text-[13px] text-[#94a3b8]">
          Pilih faktur pembelian untuk melihat kapan saja faktur itu dibayar.
        </div>
      ) : (
        <ReportPrintDocument
          title="Riwayat Utang per Faktur"
          paramLabel={`${billNumber}${vendorName ? ` · ${vendorName}` : ''} · ${periodLabel(dateFrom, dateTo)}`}
        >
          {hasRows && (
            <HistorySummaryCards
              items={[
                showOpening
                  ? { label: 'Sisa sebelum periode', value: formatCurrency(opening) }
                  : { label: 'Nilai faktur', value: formatCurrency(billTotal) },
                { label: 'Dibayar', value: `${payments.length} kali` },
                { label: 'Total dibayar', value: formatCurrency(paidTotal) },
                { label: 'Retur', value: formatCurrency(returnTotal) },
                { label: 'Sisa utang', value: formatCurrency(balance), strong: true },
              ]}
            />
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
                          <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">{formatDate(dateFrom)}</td>
                          <td colSpan={4} className="px-3 py-2.5 text-[12px] font-semibold text-[#64748b]">Saldo awal (sisa sebelum {formatDate(dateFrom)})</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#24323a]">{formatCurrency(opening)}</td>
                        </tr>
                      )}
                      {entries.map((entry) => {
                        const amount = signedAmount(entry)
                        return (
                          <tr key={entry.id} className="report-print-avoid-break border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fbfc]">
                            <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">{formatDate(entry.date)}</td>
                            <td className="px-3 py-2.5 text-[12px] text-[#64748b]">{TYPE_LABELS[entry.type]}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[#24323a]">{entry.number}</td>
                            <td className="px-3 py-2.5 text-[#64748b]">{entry.description}</td>
                            <td className={cn('px-3 py-2.5 text-right tabular-nums font-medium', amount < 0 ? 'text-[#065F46]' : 'text-[#24323a]')}>
                              {amount < 0 ? '−' : ''}{formatCurrency(Math.abs(amount))}
                            </td>
                            <td className={cn('px-3 py-2.5 text-right tabular-nums font-semibold', entry.running_balance > 0 ? 'text-[#991B1B]' : 'text-[#065F46]')}>
                              {formatCurrency(entry.running_balance)}
                            </td>
                          </tr>
                        )
                      })}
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
