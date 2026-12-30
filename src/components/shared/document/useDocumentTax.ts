import { useKontak } from '@/modules/master-data/hooks/useKontakList'
import { useTaxes } from '@/modules/settings/hooks/useTaxes'
import { FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import { useToast } from '@/hooks/useToast'
import { includedTaxOf, priceWithoutTaxOf, referencePriceOn, taxRateOn } from '@/lib/tax'
import type { IncludedTax } from '@/types/tax.types'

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
  /** Harga yang diketik sudah termasuk PPN; undefined = ikut isian awal di data kontak. */
  isTaxIncluded: boolean | undefined
  /** Pelanggan atau pemasok dokumen ini. */
  contactId: number | null | undefined
  isEditable: boolean
  /** Dokumen penjualan baru mengikuti status PKP perusahaan; pembelian tergantung pemasoknya. */
  followCompany?: boolean
}

export interface DocumentTax<TLine> {
  /** PPN dihitung otomatis; Pajak% per baris tidak bisa diketik. */
  isAuto: boolean
  /** Harga di dokumen ini sudah termasuk PPN. Hanya berarti bila `isAuto`. */
  isTaxIncluded: boolean
  /** Pilihan harga di atas masih isian awal dari data kontak. */
  isTaxIncludedFromContact: boolean
  /** Perusahaan PKP: penjualan tanpa PPN perlu bisa dijelaskan. */
  isTaxableCompany: boolean
  /** Ada baris yang jenis PPN-nya belum punya tarif pada tanggal dokumen. */
  missingRate: boolean
  isLoading: boolean
  isError: boolean
  /** Baris dengan Pajak% yang berlaku, untuk tabel dan total. */
  lines: TLine[]
  /** Pajak yang ditambahkan di atas subtotal. */
  taxAmount: number
  /** Pajak yang sudah ada di dalam subtotal (LPG 3 kg, atau harga sudah termasuk PPN). */
  includedTaxAmount: number
  /** Hanya diisi bila DPP berbeda dari subtotal. */
  dppAmount: number | undefined
  /** Penjelasan tambahan untuk produk dengan perhitungan PPN khusus. */
  note: string | null
  /** Ada produk yang harga acuannya belum diisi untuk tanggal dokumen. */
  missingReferencePrice: boolean
  toPayload: () => { is_taxable: boolean; tax_included: boolean; lines: Array<TLine & { tax_id: number | null }> }
}

/**
 * Pajak satu dokumen. Dicentang kena PPN = jenis PPN milik produk (PPN biasa bila produk tidak menentukannya),
 * dengan tarif sesuai tanggal dokumen; server menghitung ulang saat disimpan. Harga yang diketik bisa belum atau
 * sudah termasuk PPN; bila sudah, PPN diambil dari dalam harga dan total tidak berubah. Tidak dicentang = Pajak% diisi
 * manual per baris.
 */
export function useDocumentTax<TLine extends TaxableLine>({
  kind, lines, lineBase, date, isTaxable, isTaxIncluded: chosenTaxIncluded, contactId, isEditable, followCompany = false,
}: UseDocumentTaxOptions<TLine>): DocumentTax<TLine> {
  const { toast } = useToast()
  const { data, isPending, isError } = useTaxes()
  const taxes = data?.data.taxes ?? []
  const productTaxes = data?.data.products ?? []

  const isAuto = isTaxable ?? (followCompany && (data?.data.is_taxable_company ?? false))
  const defaultTax = taxes.find((tax) => tax.is_default)
  const needsContact = isEditable && isAuto && chosenTaxIncluded === undefined && Boolean(contactId)
  const contact = useKontak(needsContact ? contactId ?? undefined : undefined)
  const contactTaxIncluded = needsContact && (contact.data?.data.price_includes_tax ?? false)
  const isTaxIncluded = isAuto && (chosenTaxIncluded ?? contactTaxIncluded)

  // Dokumen yang hanya dilihat menampilkan pajak tersimpannya, bukan tarif pengaturan saat ini.
  const isCalculated = isAuto && isEditable && !isError
  const marginTaxOf = (line: TLine) => {
    const productTax = productTaxes.find((item) => item.id === line.product_id)
    const tax = taxes.find((item) => item.id === productTax?.tax_id)
    return productTax && tax?.method === 'margin_included' ? { tax, referencePrice: referencePriceOn(productTax.reference_prices, date) } : null
  }
  /** Tarif persen baris ini. Pembelian LPG 3 kg memakai PPN biasa. */
  const percentRateOf = (line: TLine) => {
    const ownTax = taxes.find((tax) => tax.id === productTaxes.find((item) => item.id === line.product_id)?.tax_id)
    return taxRateOn(ownTax?.method === 'percent' ? ownTax : defaultTax, date)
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
    const rate = percentRateOf(line)?.rate ?? 0
    return { ...line, tax_percent: rate, included_tax: isTaxIncluded && rate > 0 ? priceWithoutTaxOf(lineBase(line), rate) : null }
  })

  const includedLines = effectiveLines.filter((line) => line.included_tax)
  const taxAmount = effectiveLines.reduce((sum, line) => sum + (line.included_tax ? 0 : lineBase(line) * (line.tax_percent / 100)), 0)
  const includedTaxAmount = includedLines.reduce((sum, line) => sum + (line.included_tax?.amount ?? 0), 0)
  // Barang tanpa PPN bukan DPP.
  const otherBase = effectiveLines.reduce((sum, line) => sum + (line.included_tax || line.tax_percent <= 0 ? 0 : lineBase(line)), 0)

  let note: string | null = null
  if (kind === 'sales' && isCalculated && lines.some(marginTaxOf)) {
    note = 'PPN LPG 3 kg dihitung dari selisih harga jual di atas HJE dan sudah termasuk di dalam harga.'
  } else if (kind === 'purchase' && taxAmount + includedTaxAmount > 0 && data) {
    if (!data.data.is_taxable_company) note = 'Perusahaan ini bukan PKP, jadi PPN pembelian masuk ke harga pokok barang.'
    else if (lines.some(marginTaxOf)) note = 'PPN pembelian LPG 3 kg tidak bisa dikreditkan, jadi masuk ke harga pokok barang.'
  }

  return {
    isAuto,
    isTaxIncluded,
    isTaxIncludedFromContact: contactTaxIncluded,
    isTaxableCompany: data?.data.is_taxable_company ?? false,
    missingRate: isCalculated && !isPending && lines.some((line) => !(kind === 'sales' && marginTaxOf(line)) && percentRateOf(line) === null),
    isLoading: isPending,
    isError,
    lines: effectiveLines,
    taxAmount,
    includedTaxAmount,
    dppAmount: includedLines.length > 0 ? otherBase + includedLines.reduce((sum, line) => sum + (line.included_tax?.base ?? 0), 0) : undefined,
    note,
    missingReferencePrice: kind === 'sales' && isCalculated && lines.some((line) => marginTaxOf(line)?.referencePrice === null),
    toPayload: () => {
      // Tanpa pengaturan, dokumen perusahaan PKP bisa tersimpan tanpa PPN tanpa disadari.
      if (isPending || (needsContact && contact.isPending)) {
        toast.error('Tarif pajak masih dimuat. Coba simpan lagi sebentar.')
        throw new FormValidationAbort()
      }
      return {
        is_taxable: isAuto,
        tax_included: isTaxIncluded,
        lines: effectiveLines.map((line) => ({ ...line, included_tax: undefined, tax_id: isAuto ? defaultTax?.id ?? null : null })),
      }
    },
  }
}
