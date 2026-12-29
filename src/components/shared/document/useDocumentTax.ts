import { useTaxes } from '@/modules/settings/hooks/useTaxes'
import { FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import { useToast } from '@/hooks/useToast'
import { includedTaxOf, referencePriceOn, taxRateOn } from '@/lib/tax'
import type { IncludedTax, Tax, TaxRate } from '@/types/tax.types'

interface TaxableLine {
  product_id?: number | null
  quantity: number
  tax_percent: number
  included_tax?: IncludedTax | null
}

interface UseDocumentTaxOptions<TLine> {
  /** PPN selisih harga hanya berlaku saat menjual; saat membeli dipakai persen dokumen. */
  kind: 'sales' | 'purchase'
  lines: TLine[]
  /** Nilai baris setelah diskon, sebelum pajak. */
  lineBase: (line: TLine) => number
  date: string | undefined
  /** Isian form; undefined = pengguna belum memilih. */
  isTaxable: boolean | undefined
  taxId: number | null | undefined
  isEditable: boolean
  /** Dokumen penjualan baru mengikuti status PKP perusahaan; pembelian tergantung pemasoknya. */
  followCompany?: boolean
}

export interface DocumentTax<TLine> {
  /** PPN dihitung otomatis; Pajak% per baris tidak bisa diketik. */
  isAuto: boolean
  taxId: number | null
  options: Tax[]
  rate: TaxRate | null
  isLoading: boolean
  isError: boolean
  /** Baris dengan Pajak% yang berlaku, untuk tabel dan total. */
  lines: TLine[]
  /** Pajak yang ditambahkan di atas subtotal. */
  taxAmount: number
  /** Pajak yang sudah ada di dalam subtotal (LPG 3 kg). */
  includedTaxAmount: number
  /** Hanya diisi bila DPP berbeda dari subtotal. */
  dppAmount: number | undefined
  /** Penjelasan tambahan untuk produk dengan perhitungan PPN khusus. */
  note: string | null
  /** Ada produk yang harga acuannya belum diisi untuk tanggal dokumen. */
  missingReferencePrice: boolean
  toPayload: () => { is_taxable: boolean; tax_id: undefined; lines: Array<TLine & { tax_id: number | null }> }
}

/**
 * Pajak satu dokumen. Dicentang kena PPN = PPN milik produk, atau jenis yang dipilih di dokumen, dengan tarif
 * dari Pengaturan sesuai tanggal dokumen (server menghitung ulang saat disimpan). Tidak dicentang = Pajak%
 * diisi manual per baris.
 */
export function useDocumentTax<TLine extends TaxableLine>({
  kind, lines, lineBase, date, isTaxable, taxId, isEditable, followCompany = false,
}: UseDocumentTaxOptions<TLine>): DocumentTax<TLine> {
  const { toast } = useToast()
  const { data, isPending, isError } = useTaxes()
  const taxes = data?.data.taxes ?? []
  const productTaxes = data?.data.products ?? []

  const isAuto = isTaxable ?? (followCompany && (data?.data.is_taxable_company ?? false))
  const documentTaxes = taxes.filter((tax) => tax.method === 'percent')
  const fallback = documentTaxes.find((tax) => tax.is_default) ?? documentTaxes.find((tax) => tax.is_active)
  const selectedId = taxId ?? fallback?.id ?? null
  const rate = taxRateOn(taxes.find((tax) => tax.id === selectedId), date)

  // Dokumen yang hanya dilihat menampilkan pajak tersimpannya, bukan tarif pengaturan saat ini.
  const isCalculated = isAuto && isEditable && !isError
  const marginTaxOf = (line: TLine) => {
    const productTax = productTaxes.find((item) => item.id === line.product_id)
    const tax = taxes.find((item) => item.id === productTax?.tax_id)
    return productTax && tax?.method === 'margin_included' ? { tax, referencePrice: referencePriceOn(productTax.reference_prices, date) } : null
  }
  const effectiveLines = lines.map((line): TLine => {
    if (!isCalculated) {
      return { ...line, tax_percent: line.tax_percent ?? 0, included_tax: isEditable ? null : line.included_tax }
    }
    const margin = kind === 'sales' ? marginTaxOf(line) : null
    if (margin) {
      const included = margin.referencePrice === null ? null : includedTaxOf(lineBase(line), line.quantity, margin.referencePrice, taxRateOn(margin.tax, date)?.rate ?? 0)
      return { ...line, tax_percent: 0, included_tax: included }
    }
    const ownTax = taxes.find((tax) => tax.id === productTaxes.find((item) => item.id === line.product_id)?.tax_id)
    const lineRate = ownTax?.method === 'percent' ? taxRateOn(ownTax, date) : rate
    return { ...line, tax_percent: lineRate?.rate ?? 0, included_tax: null }
  })

  const includedLines = effectiveLines.filter((line) => line.included_tax)
  const taxAmount = effectiveLines.reduce((sum, line) => sum + lineBase(line) * (line.tax_percent / 100), 0)
  const otherBase = effectiveLines.reduce((sum, line) => sum + (line.included_tax ? 0 : lineBase(line)), 0)

  let note: string | null = null
  if (kind === 'sales' && includedLines.length > 0) {
    note = 'PPN LPG 3 kg dihitung dari selisih harga jual di atas HJE dan sudah termasuk di dalam harga.'
  } else if (kind === 'purchase' && taxAmount > 0 && data) {
    if (!data.data.is_taxable_company) note = 'Perusahaan ini bukan PKP, jadi PPN pembelian masuk ke harga pokok barang.'
    else if (lines.some(marginTaxOf)) note = 'PPN pembelian LPG 3 kg tidak bisa dikreditkan, jadi masuk ke harga pokok barang.'
  }

  return {
    isAuto,
    taxId: selectedId,
    options: documentTaxes.filter((tax) => tax.is_active || tax.id === selectedId),
    rate,
    isLoading: isPending,
    isError,
    lines: effectiveLines,
    taxAmount,
    includedTaxAmount: includedLines.reduce((sum, line) => sum + (line.included_tax?.amount ?? 0), 0),
    dppAmount: includedLines.length > 0 ? otherBase + includedLines.reduce((sum, line) => sum + (line.included_tax?.base ?? 0), 0) : undefined,
    note,
    missingReferencePrice: kind === 'sales' && isCalculated && lines.some((line) => marginTaxOf(line)?.referencePrice === null),
    toPayload: () => {
      // Tanpa pengaturan, dokumen perusahaan PKP bisa tersimpan tanpa PPN tanpa disadari.
      if (isPending) {
        toast.error('Tarif pajak masih dimuat. Coba simpan lagi sebentar.')
        throw new FormValidationAbort()
      }
      return {
        is_taxable: isAuto,
        tax_id: undefined,
        lines: effectiveLines.map((line) => ({ ...line, included_tax: undefined, tax_id: isAuto ? selectedId : null })),
      }
    },
  }
}
