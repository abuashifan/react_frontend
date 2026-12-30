import type { IncludedTax } from '@/types/tax.types'

type Amount = number | string | null | undefined

interface RawTaxDocument {
  tax_included?: boolean
  subtotal_after_discount: Amount
  line_discount_total: Amount
  header_discount_amount: Amount
  tax_total: Amount
  non_creditable_tax_total?: Amount
  grand_total: Amount
  lines?: Array<{ quantity: Amount; unit_price: Amount }>
}

interface RawTaxLine {
  tax_amount: Amount
  non_creditable_tax_amount?: Amount
  line_total: Amount
}

/**
 * Subtotal, diskon, dan pajak dokumen pembelian seperti di dokumen pemasok. PPN yang masuk harga pokok tetap
 * ditampilkan sebagai pajak; bila harganya sudah termasuk PPN, pajaknya bagian dari subtotal.
 */
export function purchaseTaxAmounts(raw: RawTaxDocument) {
  const nonCreditable = Number(raw.non_creditable_tax_total ?? 0)
  const tax = Number(raw.tax_total ?? 0) + nonCreditable
  const base = Number(raw.subtotal_after_discount ?? 0) - nonCreditable
  if (!raw.tax_included) {
    return { subtotal: base, discount_amount: Number(raw.header_discount_amount ?? 0) + Number(raw.line_discount_total ?? 0), tax_amount: tax, included_tax_amount: 0 }
  }
  // Diskon tersimpan tanpa PPN; yang ditampilkan potongan dari harga yang diketik.
  const priced = raw.lines?.reduce((sum, line) => sum + Number(line.quantity ?? 0) * Number(line.unit_price ?? 0), 0)
  return {
    subtotal: base + tax,
    discount_amount: priced === undefined ? 0 : Math.round((priced - Number(raw.grand_total ?? 0)) * 100) / 100,
    tax_amount: 0,
    included_tax_amount: tax,
  }
}

/** PPN di dalam harga satu baris; null bila pajaknya ditambahkan di atas harga atau tidak ada. */
export function purchaseIncludedTax(line: RawTaxLine, isTaxIncluded: boolean | undefined): IncludedTax | null {
  const amount = Number(line.tax_amount ?? 0) + Number(line.non_creditable_tax_amount ?? 0)
  return isTaxIncluded && amount > 0 ? { amount, base: Number(line.line_total ?? 0) - amount } : null
}
