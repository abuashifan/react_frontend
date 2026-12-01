import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { balanceText } from './historyFormat'

export interface HistorySummaryItem {
  label: string
  value: string
  strong?: boolean
}

/** Kartu ringkasan di atas laporan riwayat piutang/utang. */
export function HistorySummaryCards({ items }: { items: HistorySummaryItem[] }) {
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

/**
 * Baris "Saldo awal" di tabel riwayat saat filter tanggal awal dipakai.
 * `responsiveDescription`: kolom Keterangan (setelah Jenis dan Nomor) disembunyikan di HP,
 * jadi baris ini memecah sel supaya kolom Sisa tetap sejajar.
 */
export function HistoryOpeningRow({ dateFrom, balance, colSpan, responsiveDescription = false }: { dateFrom: string; balance: number; colSpan: number; responsiveDescription?: boolean }) {
  const label = `Saldo awal (sisa sebelum ${formatDate(dateFrom)})`
  return (
    <tr className="border-b border-[#f1f5f9] bg-[#f8fafc]">
      <td className="whitespace-nowrap px-3 py-2 text-[#64748b]">{formatDate(dateFrom)}</td>
      {responsiveDescription ? (
        <>
          <td colSpan={2} className="px-3 py-2 text-[12px] font-semibold text-[#64748b]">{label}</td>
          <td className="hidden sm:table-cell" />
          <td colSpan={2} />
        </>
      ) : (
        <td colSpan={colSpan} className="px-3 py-2 text-[12px] font-semibold text-[#64748b]">{label}</td>
      )}
      <td className="px-3 py-2 text-right font-medium tabular-nums text-[#24323a]">{balanceText(balance)}</td>
    </tr>
  )
}

/** Sel nominal: angka bila lebih dari nol, tanda "-" bila nol. */
export function HistoryMoney({ value }: { value: number }) {
  return value > 0 ? <>{formatCurrency(value)}</> : <span className="text-[#cbd5e1]">-</span>
}
