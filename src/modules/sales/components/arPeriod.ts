import { formatDate } from '@/lib/utils'

/** Label periode laporan riwayat piutang untuk lembar cetak. */
export function arPeriodLabel(from: string, to: string): string {
  if (!from && !to) return 'Semua tanggal'
  return `${from ? formatDate(from) : 'awal'} — ${to ? formatDate(to) : 'sekarang'}`
}
