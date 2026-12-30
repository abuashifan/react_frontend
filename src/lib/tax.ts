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

/** PPN di dalam harga: tarif/(100+tarif) dari selisih di atas harga acuan, dibulatkan ke dua angka di belakang koma seperti server. */
export function includedTaxOf(payable: number, quantity: number, referencePrice: number, rate: number): IncludedTax {
  const base = Math.max(0, payable - quantity * referencePrice)
  return { base, amount: Math.round(Number(((base * rate) / (100 + rate) * 100).toFixed(4))) / 100 }
}

/** Harga sudah termasuk PPN: PPN = harga x tarif/(100+tarif), sisanya harga sebelum PPN. Yang dibayar tidak berubah. */
export function priceWithoutTaxOf(payable: number, rate: number): IncludedTax {
  const { amount } = includedTaxOf(payable, 0, 0, rate)
  return { amount, base: payable - amount }
}

/**
 * Isian pajak form dari dokumen tersimpan. Dokumen bertanda kena PPN yang barisnya tidak punya jenis PPN (mis.
 * hasil impor) dibuka sebagai isian manual supaya persennya tidak berubah sendiri. Pilihan harga dokumen yang belum
 * kena PPN dibiarkan kosong, supaya ikut data kontak bila nanti dicentang.
 */
export function documentTaxValues(document: { is_taxable?: boolean; tax_included?: boolean; lines: Array<{ tax_id?: number | null }> }): { is_taxable: boolean; tax_included?: boolean } {
  const isTaxable = Boolean(document.is_taxable) && document.lines.some((line) => line.tax_id)
  return { is_taxable: isTaxable, tax_included: isTaxable ? Boolean(document.tax_included) : undefined }
}
