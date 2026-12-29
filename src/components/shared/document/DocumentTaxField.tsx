import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { formatTaxRate } from '@/lib/tax'
import { cn, formatDate } from '@/lib/utils'
import type { DocumentTax } from './useDocumentTax'

interface DocumentTaxFieldProps<TLine> {
  tax: DocumentTax<TLine>
  disabled: boolean
  onTaxableChange: (value: boolean) => void
  onTaxChange: (taxId: number) => void
}

/** Pilihan "Kena PPN" di header dokumen: dicentang = dihitung otomatis, tidak = Pajak% diisi manual. */
export function DocumentTaxField<TLine>({ tax, disabled, onTaxableChange, onTaxChange }: DocumentTaxFieldProps<TLine>) {
  const missingRate = tax.isAuto && !disabled && !tax.isLoading && !tax.isError && !tax.rate
  let hint = 'PPN tidak dihitung otomatis. Bila perlu, isi Pajak% di tiap baris.'
  if (tax.isError) hint = 'Tarif pajak gagal dimuat. Muat ulang halaman sebelum menyimpan.'
  else if (tax.missingReferencePrice) hint = 'Harga acuan (HJE) produk belum ada untuk tanggal ini. Tambahkan di Data Utama > Produk.'
  else if (missingRate) hint = 'Belum ada tarif yang berlaku pada tanggal ini. Tambahkan di Pengaturan Perusahaan, tab Pajak.'
  else if (tax.isAuto && disabled) hint = 'PPN dihitung otomatis untuk semua baris.'
  else if (tax.isAuto && tax.rate) hint = `Tarif ${formatTaxRate(tax.rate.rate)}, berlaku sejak ${formatDate(tax.rate.effective_from)}. Dihitung otomatis untuk ${tax.dppAmount === undefined ? 'semua baris' : 'barang selain LPG 3 kg'}.`

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pajak</span>
      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="flex items-center gap-2">
          <Checkbox id="document-taxable" checked={tax.isAuto} disabled={disabled || tax.isLoading} onCheckedChange={(checked) => onTaxableChange(checked === true)} />
          <Label htmlFor="document-taxable" className="cursor-pointer text-[13px] font-medium text-[#24323a]">Kena PPN</Label>
        </div>
        {tax.isAuto && tax.options.length > 1 && (
          <select
            aria-label="Jenis PPN"
            value={tax.taxId ?? ''}
            disabled={disabled}
            onChange={(event) => onTaxChange(Number(event.target.value))}
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
          >
            {tax.options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        )}
      </div>
      <p className={cn('text-[11px]', tax.isError || missingRate || tax.missingReferencePrice ? 'text-red-500' : 'text-[#64748b]')}>{hint}</p>
      {tax.note && <p className="text-[11px] text-[#64748b]">{tax.note}</p>}
    </div>
  )
}
