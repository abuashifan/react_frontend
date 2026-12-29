import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { UntaxedReasonInput } from './UntaxedReasonInput'
import type { DocumentTax } from './useDocumentTax'

interface DocumentTaxFieldProps<TLine> {
  tax: DocumentTax<TLine>
  disabled: boolean
  onTaxableChange: (value: boolean) => void
  /** Hanya Faktur Penjualan: alasan bila perusahaan PKP menjual tanpa PPN. */
  untaxedReason?: { value: string; onChange: (value: string) => void }
}

/** Pilihan "Kena PPN" di header dokumen: dicentang = dihitung otomatis menurut produknya, tidak = Pajak% diisi manual. */
export function DocumentTaxField<TLine>({ tax, disabled, onTaxableChange, untaxedReason }: DocumentTaxFieldProps<TLine>) {
  let hint = 'PPN tidak dihitung otomatis. Bila perlu, isi Pajak% di tiap baris.'
  if (tax.isError) hint = 'Tarif pajak gagal dimuat. Muat ulang halaman sebelum menyimpan.'
  else if (tax.missingReferencePrice) hint = 'Harga acuan (HJE) produk belum ada untuk tanggal ini. Tambahkan di Data Utama > Produk.'
  else if (tax.missingRate) hint = 'Belum ada tarif PPN yang berlaku pada tanggal ini. Tambahkan di Data Utama > Produk, bagian Jenis PPN.'
  else if (tax.isAuto) hint = 'PPN dihitung otomatis menurut Jenis PPN tiap produk.'

  const needsReason = tax.isTaxableCompany && !tax.isAuto && tax.taxAmount === 0

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pajak</span>
      <div className="flex min-h-9 items-center gap-2">
        <Checkbox id="document-taxable" checked={tax.isAuto} disabled={disabled || tax.isLoading} onCheckedChange={(checked) => onTaxableChange(checked === true)} />
        <Label htmlFor="document-taxable" className="cursor-pointer text-[13px] font-medium text-[#24323a]">Kena PPN</Label>
      </div>
      <p className={cn('text-[11px]', tax.isError || tax.missingRate || tax.missingReferencePrice ? 'text-red-500' : 'text-[#64748b]')}>{hint}</p>
      {tax.note && <p className="text-[11px] text-[#64748b]">{tax.note}</p>}
      {untaxedReason && needsReason && (
        <div className="mt-1 flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
          {!disabled && (
            <p className="text-[12px] text-amber-800">
              Perusahaan ini PKP. Bila barang atau jasanya kena PPN, kantor pajak bisa menagih PPN-nya ditambah denda 1%. Bila memang tidak kena, isi alasannya supaya mudah dijelaskan nanti.
            </p>
          )}
          <UntaxedReasonInput id="document-untaxed-reason" value={untaxedReason.value} onChange={untaxedReason.onChange} disabled={disabled} />
        </div>
      )}
    </div>
  )
}
