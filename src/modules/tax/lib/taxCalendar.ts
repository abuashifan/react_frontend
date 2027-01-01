import { formatCurrency, formatDate } from '@/lib/utils'
import type { TaxCalendarItem, TaxCalendarType, TaxDepositType, TaxFilingKind } from '../types/taxCalendar.types'
import { formatPeriod } from './taxFormat'

export const DEPOSIT_LABELS: Record<TaxDepositType, string> = { pph_final_umkm: 'PPh final UMKM', pph_21: 'PPh 21', pph_23: 'PPh 23', pph_4_2: 'PPh 4(2)', pph_25: 'PPh 25', pph_29: 'PPh 29' }

const TASKS: Record<TaxCalendarType, string> = {
  pph_final_umkm: 'Setor PPh final UMKM',
  pph_21: 'Setor PPh 21 karyawan',
  pph_23: 'Setor PPh 23 yang kita potong',
  pph_4_2: 'Setor PPh 4(2) yang kita potong',
  pph_25: 'Setor angsuran PPh 25',
  pph_29: 'Setor kekurangan PPh Badan (PPh 29)',
  spt_unifikasi: 'Lapor SPT Masa PPh Unifikasi',
  spt_21: 'Lapor SPT Masa PPh 21',
  ppn: 'Setor dan lapor PPN',
  spt_tahunan: 'Lapor SPT Tahunan PPh',
}

export const taskLabel = (type: TaxCalendarType): string => TASKS[type]

/** "November 2026", atau "Tahun 2026" untuk SPT Tahunan dan PPh 29. */
export const taskPeriod = ({ type, period }: { type: TaxCalendarType; period: string }): string => (period.length === 4 || type === 'pph_29' ? `Tahun ${period.slice(0, 4)}` : formatPeriod(period))

export function isFiling(item: TaxCalendarItem): item is TaxCalendarItem & { type: TaxFilingKind } {
  return item.type === 'spt_unifikasi' || item.type === 'spt_21' || item.type === 'ppn' || item.type === 'spt_tahunan'
}

/** Keterangan singkat di bawah nama kewajiban. */
export function taskHint(item: TaxCalendarItem): string | null {
  switch (item.type) {
    case 'pph_final_umkm': return 'Tidak perlu lapor terpisah: setoran yang sudah punya NTPN dianggap sudah dilaporkan.'
    case 'pph_21': return item.status === 'calculate' && item.amount === null ? 'Gaji bulan ini belum diisi.' : null
    case 'spt_21': return 'Wajib dilaporkan bila ada gaji yang dibayar, walaupun pajaknya nol.'
    case 'pph_25': return 'Setoran yang sudah punya NTPN dianggap sudah dilaporkan (PMK 81/2024 Pasal 171).'
    case 'pph_29': return 'Dilunasi sebelum SPT Tahunan dilaporkan.'
    case 'spt_unifikasi': return 'PPh 23 dan PPh 4(2) yang kita potong, dalam satu laporan.'
    case 'ppn': return item.vat ? `Keluaran ${formatCurrency(item.vat.output)}, Masukan ${formatCurrency(item.vat.input)}. Kelebihan dari bulan sebelumnya belum dihitung.` : null
    case 'spt_tahunan': return 'Untuk tahun buku Januari sampai Desember.'
    default: return null
  }
}

export function taskStatus(item: TaxCalendarItem): { label: string; className: string } {
  const waiting = 'bg-amber-50 text-amber-800'
  const quiet = 'bg-[#f1f5f9] text-[#475569]'
  const done = 'bg-emerald-50 text-emerald-700'
  switch (item.status) {
    case 'running': return { label: item.type === 'spt_tahunan' || item.type === 'pph_29' ? 'Tahun berjalan' : 'Bulan berjalan', className: quiet }
    case 'calculate': return { label: 'Belum diposting', className: waiting }
    case 'pay': return { label: (item.paid ?? 0) > 0 ? 'Kurang setor' : 'Belum disetor', className: waiting }
    case 'report': return { label: 'Belum ditandai lapor', className: item.is_tracked ? waiting : quiet }
    case 'done': return { label: item.filing ? `Sudah lapor ${formatDate(item.filing.filed_on)}` : 'Sudah disetor', className: done }
  }
}

/** Yang masih harus dibayar bila sudah ada setoran, selain itu jumlah pajaknya. */
export function taskAmount(item: TaxCalendarItem): string {
  if (item.amount === null) return '-'
  if (item.type === 'ppn' && item.amount < 0) return `Lebih bayar ${formatCurrency(-item.amount)}`
  return formatCurrency(item.status === 'pay' && item.remaining !== null ? item.remaining : item.amount)
}

export function differenceText(item: TaxCalendarItem): string | null {
  if (item.difference === 0) return null
  const change = `${item.difference > 0 ? 'bertambah' : 'berkurang'} ${formatCurrency(Math.abs(item.difference))}`
  if (item.type === 'pph_21') return `Hitungannya ${change} setelah diposting, karena data karyawan berubah. Buka halamannya untuk memperbaiki.`
  return item.type === 'pph_final_umkm' || item.type === 'pph_29'
    ? `Hitungannya ${change} setelah diposting. Buka halamannya untuk menghitung ulang.`
    : `Angkanya ${change} setelah dilaporkan. Mungkin perlu SPT pembetulan, tanyakan ke konsultan pajak.`
}
