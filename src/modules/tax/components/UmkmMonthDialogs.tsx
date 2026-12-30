import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency } from '@/lib/utils'
import { usePayUmkmMonth, useSaveUmkmMonth } from '../hooks/useUmkmTax'
import { formatPeriod } from '../lib/taxFormat'
import { umkmMonthSchema, type UmkmMonthFormValues } from '../schemas/umkmTaxSchema'
import type { UmkmMonth } from '../types/umkmTax.types'
import { amountClass, TaxDialog, TaxField } from './TaxDialog'
import { TaxPaymentDialog } from './TaxPaymentDialog'

const ADJUSTMENTS: { name: 'outside_turnover' | 'excluded_turnover' | 'withheld_tax'; label: string; hint: string }[] = [
  { name: 'outside_turnover', label: 'Omzet di luar Finlite', hint: 'Penjualan bulan ini yang tidak dicatat di sini, misalnya sebelum memakai Finlite. Ditambahkan ke omzet.' },
  { name: 'excluded_turnover', label: 'Omzet yang tidak kena 0,5%', hint: 'Bagian penjualan yang pajaknya sudah final lewat cara lain, misalnya LPG 3 kg. Dikurangkan dari omzet.' },
  { name: 'withheld_tax', label: 'PPh yang sudah dipotong pembeli', hint: 'Isi dari bukti potong 0,5% yang belum dicatat di Penerimaan Penjualan. Yang dicatat di sana dihitung otomatis.' },
]

/** Angka bulan itu yang tidak bisa dibaca dari pembukuan. */
export function UmkmAdjustmentDialog({ month, onClose }: { month: UmkmMonth; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveUmkmMonth(month.period)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<UmkmMonthFormValues>({
    resolver: zodResolver(umkmMonthSchema),
    defaultValues: { outside_turnover: month.outside_turnover, excluded_turnover: month.excluded_turnover, withheld_tax: month.withheld_manual, note: month.note ?? '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ ...values, note: values.note.trim() || null })
      toast.success('Isian tambahan disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan isian tambahan.'))
    }
  })

  return (
    <TaxDialog title={`Isian Tambahan ${formatPeriod(month.period)}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      {ADJUSTMENTS.map(({ name, label, hint }) => (
        <TaxField
          key={name}
          id={`umkm-${name}`}
          label={label}
          hint={name === 'withheld_tax' && month.withheld_recorded > 0
            ? `${formatCurrency(month.withheld_recorded)} dari Penerimaan Penjualan sudah dihitung otomatis. Di sini isi hanya potongan lain yang belum dicatat di sana.`
            : hint}
          error={errors[name]?.message}
        >
          <Controller control={control} name={name} render={({ field }) => (
            <AmountInput id={`umkm-${name}`} value={field.value} onChange={field.onChange} decimals={2} blankOnZero={false} className={amountClass} />
          )} />
        </TaxField>
      ))}
      <TaxField id="umkm-note" label="Catatan" error={errors.note?.message}>
        <Textarea id="umkm-note" {...register('note')} rows={2} className="resize-none text-[13px]" placeholder="Mis. nomor bukti potong atau sebab angkanya" />
      </TaxField>
    </TaxDialog>
  )
}

export function UmkmPaymentDialog({ month, onClose }: { month: UmkmMonth; onClose: () => void }) {
  const pay = usePayUmkmMonth(month.period)
  return (
    <TaxPaymentDialog
      title={`Catat Setoran ${formatPeriod(month.period)}`}
      period={month.period}
      remaining={month.remaining}
      note="Bila punya beberapa tempat usaha, setorannya dibayar dan dicatat per tempat."
      onPay={pay.mutateAsync}
      onClose={onClose}
    />
  )
}
