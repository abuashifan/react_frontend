import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import type { CorporateStatus, CorporateYear, CreditCode, FiscalAccount, FiscalGroup, FiscalMethod, InstallmentMonth } from '../types/corporateTax.types'

export const GROUP_LABELS: Record<FiscalGroup, string> = {
  group_1: 'Kelompok 1 (4 tahun)',
  group_2: 'Kelompok 2 (8 tahun)',
  group_3: 'Kelompok 3 (16 tahun)',
  group_4: 'Kelompok 4 (20 tahun)',
  building_permanent: 'Bangunan permanen (20 tahun)',
  building_temporary: 'Bangunan tidak permanen (10 tahun)',
  none: 'Tidak disusutkan (tanah, aset dalam pembangunan)',
}

/** Contoh jenis harta tiap kelompok (PMK 72/2023 Lampiran). */
export const GROUP_HINTS: Record<FiscalGroup, string> = {
  group_1: 'Misalnya komputer, printer, sepeda motor, perabot dari kayu, dan perkakas.',
  group_2: 'Misalnya mobil, truk, AC, dan perabot dari logam.',
  group_3: 'Harta yang tidak ada di daftar peraturan juga memakai kelompok ini.',
  group_4: 'Misalnya mesin berat dan kapal besar.',
  building_permanent: 'Bangunan hanya boleh memakai garis lurus.',
  building_temporary: 'Bangunan dari bahan yang tidak tahan lama atau yang bisa dipindahkan.',
  none: 'Nilainya tidak pernah menjadi biaya sampai asetnya dijual.',
}

export const METHOD_LABELS: Record<FiscalMethod, string> = {
  straight_line: 'Garis lurus (sama besar tiap tahun)',
  declining_balance: 'Saldo menurun (besar di awal)',
}

export const CREDIT_LABELS: Record<CreditCode, string> = {
  pph_22: 'PPh 22 (impor, bendahara pemerintah, dan sejenisnya)',
  pph_23: 'PPh 23 (bukti potong yang belum dicatat di Penerimaan Penjualan)',
  pph_24: 'PPh 24 (pajak yang dibayar di luar negeri)',
  pph_25: 'PPh 25 (angsuran yang belum dicatat di Finlite)',
}

export const isBuilding = (group: FiscalGroup): boolean => group === 'building_permanent' || group === 'building_temporary'

const quiet = 'bg-[#f1f5f9] text-[#475569]'
const waiting = 'bg-amber-50 text-amber-800'
const done = 'bg-emerald-50 text-emerald-700'

export const CORPORATE_STATUS: Record<CorporateStatus, { label: string; className: string }> = {
  running: { label: 'Tahun berjalan', className: quiet },
  ready: { label: 'Belum diposting', className: waiting },
  nil: { label: 'Tidak ada yang disetor', className: quiet },
  posted: { label: 'Belum disetor', className: waiting },
  partial: { label: 'Kurang setor', className: waiting },
  paid: { label: 'Sudah disetor', className: done },
  overpaid: { label: 'Lebih bayar', className: quiet },
}

export const INSTALLMENT_STATUS: Record<InstallmentMonth['status'], { label: string; className: string }> = {
  unknown: { label: 'Belum diketahui', className: waiting },
  nil: { label: 'Tidak ada angsuran', className: quiet },
  future: { label: 'Belum mulai', className: quiet },
  running: { label: 'Bulan berjalan', className: quiet },
  due: { label: 'Belum disetor', className: waiting },
  partial: { label: 'Kurang setor', className: waiting },
  paid: { label: 'Sudah disetor', className: done },
}

export function statusText(data: CorporateYear): string {
  switch (data.status) {
    case 'running': return `Tahun ${data.year} belum selesai, jadi angkanya masih berubah. Posting setelah tahun berganti.`
    case 'ready': return `Posting sebelum menutup tahun buku ${data.year}. Batas setor dan lapor ${formatDate(data.due_date, 'long')}.`
    case 'nil': return 'Tidak ada kekurangan pajak yang harus disetor. SPT Tahunan tetap harus dilaporkan.'
    case 'overpaid': return 'Kelebihannya tetap tercatat sebagai pajak dibayar di muka sampai dikembalikan kantor pajak.'
    case 'paid': return data.excess_paid > 0 ? `Setoran lebih ${formatCurrency(data.excess_paid)} dari yang diposting. Tanyakan ke konsultan pajak cara memakainya.` : 'Sudah disetor semua.'
    default: return `Setor sebelum SPT Tahunan dilaporkan, paling lambat ${formatDate(data.due_date, 'long')}.${data.paid > 0 ? ` Sudah disetor ${formatCurrency(data.paid)}, sisa ${formatCurrency(data.remaining)}.` : ''}`
  }
}

/** Nilai akun menurut pajak setelah dikoreksi. */
export const fiscalAmount = (account: FiscalAccount): number => account.amount + (account.type === 'revenue' ? 1 : -1) * account.correction

export const formatPercent = (value: number): string => `${formatNumber(value, Number.isInteger(value) ? 0 : 2)}%`
