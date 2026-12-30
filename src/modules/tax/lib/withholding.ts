import type { WithholdingLine, WithholdingOption, WithholdingOptions, WithholdingTaxType } from '../types/withholding.types'

export const WITHHOLDING_LABELS: Record<WithholdingTaxType, string> = { pph_23: 'PPh 23', pph_4_2: 'PPh 4(2)' }

/** Dasar dan PPh dibulatkan ke rupiah penuh, sama seperti server. */
export function withholdingTax(base: number, rate: number): number {
  return Math.round(Number(((Math.round(base) * rate) / 100).toFixed(4)))
}

/** Tarif pada tanggal dokumen; yang tidak punya NPWP memakai tarif lebih tinggi untuk PPh 23. */
export function withholdingRate(option: WithholdingOption, hasTaxNumber: boolean): number {
  return hasTaxNumber ? option.rate : option.rate_without_tax_number
}

/** PPh yang dipotong di satu baris Kas Keluar. Sebelum pilihan jenisnya termuat, pakai angka tersimpan. */
export function madeWithholding(line: WithholdingLine & { amount: number }, options: WithholdingOptions | undefined): number {
  if (!line.withholding_code) return 0
  const option = options?.options.find((item) => item.code === line.withholding_code)
  if (!option) return line.withholding_amount ?? 0
  return withholdingTax(line.withholding_base ?? line.amount, withholdingRate(option, options?.contact?.has_tax_number ?? false))
}
