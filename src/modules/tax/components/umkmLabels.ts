import { formatCurrency } from '@/lib/utils'
import type { RevenueTreatment, TurnoverLine, UmkmMonthStatus, UmkmMonthSummary } from '../types/umkmTax.types'

export const TREATMENT_LABELS: Record<RevenueTreatment, string> = {
  turnover: 'Omzet usaha (kena 0,5%)',
  other_final: 'Sudah kena PPh final lain',
  not_turnover: 'Bukan hasil usaha',
  returns: 'Retur penjualan',
  discounts: 'Potongan penjualan',
}

/** Judul dan sebab tiap kelompok di daftar transaksi. */
export function lineInfo(line: TurnoverLine, deductReturns: boolean): { title: string; counted: boolean; reason: string } {
  switch (line) {
    case 'turnover':
      return { title: 'Omzet usaha', counted: true, reason: 'Semua penjualan yang sudah diposting, dengan atau tanpa PPN. Yang dihitung harga sebelum PPN dan sebelum potongan.' }
    case 'returns':
      return deductReturns
        ? { title: 'Retur penjualan', counted: true, reason: 'Dikurangkan dari omzet karena dipilih di Pengaturan Omzet.' }
        : { title: 'Retur penjualan', counted: false, reason: 'Peraturan tidak menyebut retur boleh mengurangi omzet, jadi tidak dikurangkan. Tanyakan ke konsultan pajak, lalu ubah di Pengaturan Omzet bila boleh.' }
    case 'discounts':
      return { title: 'Potongan penjualan', counted: false, reason: 'Omzet dihitung sebelum potongan, jadi potongan tidak dikurangkan (PP 55/2022 Pasal 60).' }
    case 'other_final':
      return { title: 'Sudah kena PPh final lain', counted: false, reason: 'Misalnya sewa tanah dan bangunan. Pajaknya dihitung dengan tarifnya sendiri (PP 20/2026 Pasal 56).' }
    case 'not_turnover':
      return { title: 'Bukan hasil usaha', counted: false, reason: 'Misalnya bunga bank, yang pajaknya sudah dipotong bank.' }
    case 'opening':
      return { title: 'Pendapatan dari saldo awal', counted: false, reason: 'Ini penjualan sebelum memakai Finlite, dan bulannya tidak diketahui. Isi omzet tiap bulan itu di Isian Tambahan supaya ikut dihitung.' }
  }
}

export const STATUS_LABELS: Record<UmkmMonthStatus, { label: string; className: string }> = {
  future: { label: 'Belum mulai', className: 'bg-[#f1f5f9] text-[#64748b]' },
  running: { label: 'Bulan berjalan', className: 'bg-[#f1f5f9] text-[#475569]' },
  ready: { label: 'Belum diposting', className: 'bg-amber-50 text-amber-800' },
  nil: { label: 'Tidak perlu setor', className: 'bg-[#f1f5f9] text-[#475569]' },
  posted: { label: 'Belum disetor', className: 'bg-amber-50 text-amber-800' },
  partial: { label: 'Kurang setor', className: 'bg-amber-50 text-amber-800' },
  settled: { label: 'Dibayar sebelumnya', className: 'bg-emerald-50 text-emerald-700' },
  paid: { label: 'Sudah disetor', className: 'bg-emerald-50 text-emerald-700' },
}

/** Peringatan bila yang dibayar di luar menu Pajak berbeda dari hitungan Finlite. */
export function settledGapText(month: UmkmMonthSummary): string | null {
  if (month.status !== 'settled' || month.settled_gap === 0) return null
  const gap = formatCurrency(Math.abs(month.settled_gap))
  return month.settled_gap > 0
    ? `Yang dibayar ${formatCurrency(month.paid)}, lebih kecil ${gap} dari hitungan Finlite ${formatCurrency(month.due)}. Periksa omzetnya. Bila memang kurang bayar, tanyakan ke konsultan pajak cara membetulkannya.`
    : `Yang dibayar ${formatCurrency(month.paid)}, lebih besar ${gap} dari hitungan Finlite ${formatCurrency(month.due)}. Mungkin ada omzet yang belum dicatat di Finlite. Periksa Isian Tambahan.`
}

/** Masih ada yang harus disetor dan batas waktunya sudah lewat. */
export function isLate(month: UmkmMonthSummary, today: string): boolean {
  return month.due_date !== null && month.due_date < today && (month.status === 'ready' || month.remaining > 0)
}
