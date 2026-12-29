import type { Tax, TaxRate } from '@/types/tax.types'

/** Tarif yang berlaku pada tanggal itu; null bila belum ada. `rates` terurut dari yang terbaru. */
export function taxRateOn(tax: Tax | undefined, date: string | undefined): TaxRate | null {
  if (!tax || !date) return null
  return tax.rates.find((rate) => rate.effective_from <= date) ?? null
}

/** 11 → "11%", 1.1 → "1,1%". */
export function formatTaxRate(rate: number): string {
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(rate)}%`
}

/**
 * Isian pajak form dari dokumen tersimpan. Dokumen bertanda kena PPN tanpa pilihan pajak (mis. hasil impor)
 * dibuka sebagai isian manual supaya persennya tidak berubah sendiri.
 */
export function documentTaxValues(document: { is_taxable?: boolean; lines: Array<{ tax_id?: number | null }> }): { is_taxable: boolean; tax_id: number | null } {
  const taxId = document.lines.find((line) => line.tax_id)?.tax_id ?? null
  return { is_taxable: Boolean(document.is_taxable) && taxId !== null, tax_id: taxId }
}
