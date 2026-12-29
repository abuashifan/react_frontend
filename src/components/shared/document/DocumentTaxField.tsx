import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import type { DocumentTax } from './useDocumentTax'

interface DocumentTaxFieldProps<TLine> {
  tax: DocumentTax<TLine>
  disabled: boolean
  onTaxableChange: (value: boolean) => void
}

/** Pilihan "Kena PPN" di header dokumen: dicentang = dihitung otomatis menurut produknya, tidak = Pajak% diisi manual. */
export function DocumentTaxField<TLine>({ tax, disabled, onTaxableChange }: DocumentTaxFieldProps<TLine>) {
  let hint = 'PPN tidak dihitung otomatis. Bila perlu, isi Pajak% di tiap baris.'
  if (tax.isError) hint = 'Tarif pajak gagal dimuat. Muat ulang halaman sebelum menyimpan.'
  else if (tax.missingReferencePrice) hint = 'Harga acuan (HJE) produk belum ada untuk tanggal ini. Tambahkan di Data Utama > Produk.'
  else if (tax.missingRate) hint = 'Belum ada tarif PPN yang berlaku pada tanggal ini. Tambahkan di Data Utama > Produk, bagian Jenis PPN.'
  else if (tax.isAuto) hint = 'PPN dihitung otomatis menurut Jenis PPN tiap produk.'

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pajak</span>
      <div className="flex min-h-9 items-center gap-2">
        <Checkbox id="document-taxable" checked={tax.isAuto} disabled={disabled || tax.isLoading} onCheckedChange={(checked) => onTaxableChange(checked === true)} />
        <Label htmlFor="document-taxable" className="cursor-pointer text-[13px] font-medium text-[#24323a]">Kena PPN</Label>
      </div>
      <p className={cn('text-[11px]', tax.isError || tax.missingRate || tax.missingReferencePrice ? 'text-red-500' : 'text-[#64748b]')}>{hint}</p>
      {tax.note && <p className="text-[11px] text-[#64748b]">{tax.note}</p>}
    </div>
  )
}
