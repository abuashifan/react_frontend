import { useTaxes } from '@/modules/settings/hooks/useTaxes'
import { FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import { useToast } from '@/hooks/useToast'
import { taxRateOn } from '@/lib/tax'
import type { Tax, TaxRate } from '@/types/tax.types'

interface UseDocumentTaxOptions<TLine> {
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
  taxAmount: number
  toPayload: () => { is_taxable: boolean; tax_id: undefined; lines: Array<TLine & { tax_id: number | null }> }
}

/**
 * Pajak satu dokumen. Dicentang kena PPN = tarif diambil dari Pengaturan sesuai tanggal dokumen (server
 * menghitung ulang saat disimpan). Tidak dicentang = Pajak% diisi manual per baris.
 */
export function useDocumentTax<TLine extends { tax_percent: number }>({
  lines, lineBase, date, isTaxable, taxId, isEditable, followCompany = false,
}: UseDocumentTaxOptions<TLine>): DocumentTax<TLine> {
  const { toast } = useToast()
  const { data, isPending, isError } = useTaxes()
  const taxes = data?.data.taxes ?? []

  const isAuto = isTaxable ?? (followCompany && (data?.data.is_taxable_company ?? false))
  const fallback = taxes.find((tax) => tax.is_default) ?? taxes.find((tax) => tax.is_active)
  const selectedId = taxId ?? fallback?.id ?? null
  const rate = taxRateOn(taxes.find((tax) => tax.id === selectedId), date)

  // Dokumen yang hanya dilihat menampilkan persen tersimpannya, bukan tarif pengaturan saat ini.
  const effectiveLines = lines.map((line) => ({
    ...line,
    tax_percent: isAuto && isEditable && !isError ? (rate?.rate ?? 0) : (line.tax_percent ?? 0),
  }))

  return {
    isAuto,
    taxId: selectedId,
    options: taxes.filter((tax) => tax.is_active || tax.id === selectedId),
    rate,
    isLoading: isPending,
    isError,
    lines: effectiveLines,
    taxAmount: effectiveLines.reduce((sum, line) => sum + lineBase(line) * (line.tax_percent / 100), 0),
    toPayload: () => {
      // Tanpa pengaturan, dokumen perusahaan PKP bisa tersimpan tanpa PPN tanpa disadari.
      if (isPending) {
        toast.error('Tarif pajak masih dimuat. Coba simpan lagi sebentar.')
        throw new FormValidationAbort()
      }
      return {
        is_taxable: isAuto,
        tax_id: undefined,
        lines: effectiveLines.map((line) => ({ ...line, tax_id: isAuto ? selectedId : null })),
      }
    },
  }
}
