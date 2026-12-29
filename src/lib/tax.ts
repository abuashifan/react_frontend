import type { IncludedTax, ReferencePrice, Tax, TaxRate } from '@/types/tax.types'

/** Tarif yang berlaku pada tanggal itu; null bila belum ada. `rates` terurut dari yang terbaru. */
export function taxRateOn(tax: Tax | undefined, date: string | undefined): TaxRate | null {
  if (!tax || !date) return null
  return tax.rates.find((rate) => rate.effective_from <= date) ?? null
}

/** 11 → "11%", 1.1 → "1,1%". */
export function formatTaxRate(rate: number): string {
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(rate)}%`
}

/** Harga acuan yang berlaku pada tanggal itu; null bila belum ada. Daftar terurut dari yang terbaru. */
export function referencePriceOn(prices: ReferencePrice[], date: string | undefined): number | null {
  if (!date) return null
  return prices.find((price) => price.effective_from <= date)?.price ?? null
}

/** PPN di dalam harga: tarif/(100+tarif) dari selisih di atas harga acuan, dibulatkan ke bawah seperti server. */
export function includedTaxOf(payable: number, quantity: number, referencePrice: number, rate: number): IncludedTax {
  const base = Math.max(0, payable - quantity * referencePrice)
  return { base, amount: Math.floor(Number(((base * rate) / (100 + rate)).toFixed(6))) }
}

/**
 * Isian pajak form dari dokumen tersimpan. Dokumen bertanda kena PPN tanpa pilihan pajak (mis. hasil impor)
 * dibuka sebagai isian manual supaya persennya tidak berubah sendiri. PPN milik produk bukan pilihan dokumen.
 */
export function documentTaxValues(document: {
  is_taxable?: boolean
  lines: Array<{ tax_id?: number | null; product?: { tax_id?: number | null } | null }>
}): { is_taxable: boolean; tax_id: number | null } {
  const taxed = document.lines.filter((line) => line.tax_id)
  return {
    is_taxable: Boolean(document.is_taxable) && taxed.length > 0,
    tax_id: taxed.find((line) => line.tax_id !== line.product?.tax_id)?.tax_id ?? null,
  }
}
