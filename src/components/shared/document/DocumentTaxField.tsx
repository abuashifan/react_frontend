import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { UntaxedReasonInput } from './UntaxedReasonInput'
import type { DocumentTax } from './useDocumentTax'

interface DocumentTaxFieldProps<TLine> {
  tax: DocumentTax<TLine>
  /** Sebutan kontak dokumen ini, mis. "pelanggan". */
  partyLabel: string
  disabled: boolean
  onTaxableChange: (value: boolean) => void
  onTaxIncludedChange: (value: boolean) => void
  /** Hanya Faktur Penjualan: alasan bila perusahaan PKP menjual tanpa PPN. */
  untaxedReason?: { value: string; onChange: (value: string) => void }
}

const PRICE_CHOICES = [
  { included: false, label: 'Harga belum termasuk PPN', hint: 'PPN ditambahkan di atas harga.' },
  { included: true, label: 'Harga sudah termasuk PPN', hint: 'PPN diambil dari dalam harga. Yang dibayar tetap sebesar harga itu.' },
]

/**
 * Pilihan "Kena PPN" di header dokumen: dicentang = dihitung otomatis menurut produknya, tidak = Pajak% diisi manual.
 * Setelah dicentang, satu pilihan untuk seluruh dokumen: harganya belum atau sudah termasuk PPN.
 */
export function DocumentTaxField<TLine>({ tax, partyLabel, disabled, onTaxableChange, onTaxIncludedChange, untaxedReason }: DocumentTaxFieldProps<TLine>) {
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
      {tax.isAuto && (
        <div role="radiogroup" aria-label="Harga di dokumen ini" className="mt-1 flex flex-col gap-1.5">
          {PRICE_CHOICES.map((choice) => (
            <label key={choice.label} className={cn('flex items-start gap-2 text-[13px] text-[#24323a]', disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer')}>
              <input
                type="radio"
                name="document-tax-included"
                className="mt-0.5 accent-[#5c9ead]"
                checked={tax.isTaxIncluded === choice.included}
                disabled={disabled}
                onChange={() => onTaxIncludedChange(choice.included)}
              />
              <span>
                {choice.label}
                <span className="block text-[11px] text-[#64748b]">{choice.hint}</span>
              </span>
            </label>
          ))}
          {tax.isTaxIncludedFromContact && <p className="text-[11px] text-[#64748b]">Isian awal dari data {partyLabel}. Bisa diubah untuk dokumen ini.</p>}
        </div>
      )}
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
