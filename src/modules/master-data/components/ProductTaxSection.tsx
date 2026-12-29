import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Controller, useFieldArray, useWatch, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FieldError } from '@/components/shared/form/FieldError'
import { FormSection } from '@/components/shared/form/FormSection'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatTaxRate, taxRateOn } from '@/lib/tax'
import { usePermission } from '@/hooks/usePermission'
import { cn, fieldErrorClass, todayInputValue } from '@/lib/utils'
import { useTaxes } from '@/modules/settings/hooks/useTaxes'
import type { Tax } from '@/types/tax.types'
import type { ProdukFormValues } from '../schemas/produkSchema'
import { TaxRatesDialog } from './TaxRatesDialog'

const LABEL_CLASS = 'text-[11px] font-semibold uppercase tracking-wide text-[#64748b]'

function taxLabel(tax: Tax): string {
  const rate = taxRateOn(tax, todayInputValue())
  if (!rate) return tax.name
  return `${tax.name} (${formatTaxRate(rate.rate)}${tax.method === 'margin_included' ? ' dari selisih harga' : ''})`
}

interface ProductTaxSectionProps {
  control: Control<ProdukFormValues>
  register: UseFormRegister<ProdukFormValues>
  errors: FieldErrors<ProdukFormValues>
}

/** Jenis PPN produk, beserta harga acuan bertanggal (HJE) untuk PPN yang dihitung dari selisih harga. */
export function ProductTaxSection({ control, register, errors }: ProductTaxSectionProps) {
  const { data, isError } = useTaxes()
  const { can } = usePermission()
  const [isRatesOpen, setRatesOpen] = useState(false)
  const taxId = useWatch({ control, name: 'tax_id' }) ?? null
  const { fields, append, remove } = useFieldArray({ control, name: 'reference_prices' })
  const taxes = data?.data.taxes ?? []
  const defaultTax = taxes.find((tax) => tax.is_default)
  const usesMargin = taxes.find((tax) => tax.id === taxId)?.method === 'margin_included'
  const listError = errors.reference_prices?.message ?? errors.reference_prices?.root?.message

  return (
    <FormSection title="PPN">
      <div className="flex flex-col gap-1">
        <Label htmlFor="product-tax" className={LABEL_CLASS}>Jenis PPN</Label>
        <Controller
          name="tax_id"
          control={control}
          render={({ field }) => (
            <select
              id="product-tax"
              value={field.value ?? defaultTax?.id ?? ''}
              disabled={!defaultTax}
              onChange={(event) => {
                const next = Number(event.target.value)
                // PPN biasa disimpan kosong: itu bawaan setiap produk.
                field.onChange(next === defaultTax?.id ? null : next)
                if (taxes.find((tax) => tax.id === next)?.method === 'margin_included' && fields.length === 0) append({ price: 0, effective_from: todayInputValue() })
              }}
              className="h-9 rounded-md border border-input bg-background px-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {!defaultTax && <option value="">{isError ? 'Gagal dimuat' : 'Memuat...'}</option>}
              {taxes.filter((tax) => tax.is_active || tax.id === field.value).map((tax) => <option key={tax.id} value={tax.id}>{taxLabel(tax)}</option>)}
            </select>
          )}
        />
        <FieldError message={isError ? 'Daftar PPN gagal dimuat. Muat ulang halaman.' : errors.tax_id?.message} />
        <p className="text-[11px] text-[#64748b]">Dipakai otomatis di dokumen yang dicentang Kena PPN.</p>
        {can('settings.company.edit') && data && (
          <Button type="button" variant="outline" size="sm" className="mt-1 w-fit" onClick={() => setRatesOpen(true)}>Lihat atau Ubah Tarif</Button>
        )}
        <TaxRatesDialog open={isRatesOpen} onClose={() => setRatesOpen(false)} taxes={taxes} />
      </div>

      {usesMargin && (
        <div className="flex flex-col gap-2 md:col-span-2">
          <span className={LABEL_CLASS}>Harga Acuan (HJE) per satuan</span>
          <p className="text-[11px] text-[#64748b]">
            Agen mengisi Harga Jual Eceran (HJE); pangkalan mengisi harga jual agen. Bila harganya berubah, tambahkan baris baru dengan tanggal mulainya supaya dokumen lama tidak ikut berubah.
          </p>
          {fields.map((item, index) => (
            <div key={item.id} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <Input type="date" aria-label={`Mulai berlaku ${index + 1}`} {...register(`reference_prices.${index}.effective_from`)} className={cn('h-9 text-[13px]', fieldErrorClass(errors.reference_prices?.[index]?.effective_from))} />
                <FieldError message={errors.reference_prices?.[index]?.effective_from?.message} />
              </div>
              <div className="min-w-0 flex-1">
                <Controller
                  name={`reference_prices.${index}.price`}
                  control={control}
                  render={({ field }) => (
                    <AmountInput value={field.value ?? 0} onChange={field.onChange} decimals={2} ariaLabel={`Harga acuan ${index + 1}`} className="h-9 text-right text-[13px]" />
                  )}
                />
                <FieldError message={errors.reference_prices?.[index]?.price?.message} />
              </div>
              <button type="button" aria-label={`Hapus harga acuan ${index + 1}`} onClick={() => remove(index)} className="mt-1 rounded p-1.5 text-[#94a3b8] hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <FieldError message={listError} />
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => append({ price: 0, effective_from: todayInputValue() })}>Tambah Harga Acuan</Button>
        </div>
      )}
    </FormSection>
  )
}
