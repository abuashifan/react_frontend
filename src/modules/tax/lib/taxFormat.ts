import { formatTaxRate } from '@/lib/tax'
import { formatCurrency, formatNumber } from '@/lib/utils'
import type { TaxRule } from '../types/tax.types'

/** Nilai aturan pajak dengan satuannya, mis. "0,5%", "4 tahun pajak", "tanggal 15". */
export function formatRuleValue({ value, unit }: Pick<TaxRule, 'value' | 'unit'>): string {
  switch (unit) {
    case 'percent': return formatTaxRate(value)
    case 'amount': return formatCurrency(value)
    case 'years': return `${value} tahun pajak`
    case 'life': return `${value} tahun`
    case 'year': return String(value)
    case 'day': return value >= 31 ? 'akhir bulan' : `tanggal ${value}`
    case 'months': return `${value} bulan`
    default: return `${formatNumber(value)} kali`
  }
}

/** "2026-10" → "Oktober 2026". */
export function formatPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1))
}

/** Angka pengurang; nol tetap "Rp 0", bukan "-Rp 0". */
export const minusCurrency = (amount: number): string => formatCurrency(amount === 0 ? 0 : -amount)
