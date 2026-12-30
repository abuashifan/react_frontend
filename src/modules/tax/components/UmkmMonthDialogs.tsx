import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, todayInputValue } from '@/lib/utils'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { usePayUmkmMonth, useSaveUmkmMonth } from '../hooks/useUmkmTax'
import { formatPeriod } from '../lib/taxFormat'
import { umkmMonthSchema, umkmPaymentSchema, type UmkmMonthFormValues, type UmkmPaymentFormValues } from '../schemas/umkmTaxSchema'
import type { UmkmMonth } from '../types/umkmTax.types'
import { TaxDialog, TaxField } from './TaxDialog'

const amountClass = 'h-9 w-full rounded-md border border-input px-3 text-right text-[13px] tabular-nums'

const ADJUSTMENTS: { name: 'outside_turnover' | 'excluded_turnover' | 'withheld_tax'; label: string; hint: string }[] = [
  { name: 'outside_turnover', label: 'Omzet di luar Finlite', hint: 'Penjualan bulan ini yang tidak dicatat di sini, misalnya sebelum memakai Finlite. Ditambahkan ke omzet.' },
  { name: 'excluded_turnover', label: 'Omzet yang tidak kena 0,5%', hint: 'Bagian penjualan yang pajaknya sudah final lewat cara lain, misalnya LPG 3 kg. Dikurangkan dari omzet.' },
  { name: 'withheld_tax', label: 'PPh yang sudah dipotong pembeli', hint: 'Isi dari bukti potong 0,5% yang diterima, misalnya dari instansi pemerintah. Mengurangi yang harus disetor sendiri.' },
]

/** Angka bulan itu yang tidak bisa dibaca dari pembukuan. */
export function UmkmAdjustmentDialog({ month, onClose }: { month: UmkmMonth; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveUmkmMonth(month.period)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<UmkmMonthFormValues>({
    resolver: zodResolver(umkmMonthSchema),
    defaultValues: { outside_turnover: month.outside_turnover, excluded_turnover: month.excluded_turnover, withheld_tax: month.withheld_tax, note: month.note ?? '' },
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
        <TaxField key={name} id={`umkm-${name}`} label={label} hint={hint} error={errors[name]?.message}>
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

/** Mencatat setoran yang sudah dibayar lewat bank atau Coretax. */
export function UmkmPaymentDialog({ month, onClose }: { month: UmkmMonth; onClose: () => void }) {
  const { toast } = useToast()
  const pay = usePayUmkmMonth(month.period)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<UmkmPaymentFormValues>({
    resolver: zodResolver(umkmPaymentSchema(month.remaining, month.period)),
    defaultValues: { payment_date: todayInputValue(), amount: month.remaining, billing_code: '', ntpn: '', note: '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await pay.mutateAsync({ ...values, billing_code: values.billing_code || null, ntpn: values.ntpn.toUpperCase() || null, note: values.note.trim() || null })
      toast.success(`Setoran ${formatCurrency(values.amount)} dicatat.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal mencatat setoran.'))
    }
  })

  return (
    <TaxDialog title={`Catat Setoran ${formatPeriod(month.period)}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan Setoran">
      <p className="text-[13px] text-[#475569]">
        Finlite hanya mencatat. Bayar dulu lewat Coretax atau bank, lalu catat di sini. Sisa yang belum disetor{' '}
        <span className="font-semibold tabular-nums text-[#24323a]">{formatCurrency(month.remaining)}</span>. Bila punya beberapa tempat usaha, setorannya dibayar dan dicatat per tempat.
      </p>
      <TaxField id="umkm-payment-date" label="Tanggal setor" error={errors.payment_date?.message}>
        <Input id="umkm-payment-date" type="date" min={`${month.period}-01`} {...register('payment_date')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.payment_date))} />
      </TaxField>
      <TaxField id="umkm-payment-account" label="Dibayar dari">
        <Controller control={control} name="cash_bank_account_id" render={({ field }) => (
          <SearchableSelect
            cacheKey="coa"
            value={field.value ?? null}
            onChange={(value) => field.onChange(value ?? undefined)}
            onSearch={(query) => coaApi.search(query, { is_cash_bank: true, is_active: true })}
            placeholder="Pilih akun kas atau bank..."
            error={errors.cash_bank_account_id?.message}
          />
        )} />
      </TaxField>
      <TaxField id="umkm-payment-amount" label="Jumlah setoran" error={errors.amount?.message}>
        <Controller control={control} name="amount" render={({ field }) => (
          <AmountInput id="umkm-payment-amount" value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
        )} />
      </TaxField>
      <div className="grid gap-4 sm:grid-cols-2">
        <TaxField id="umkm-billing" label="Kode billing" error={errors.billing_code?.message}>
          <Input id="umkm-billing" {...register('billing_code')} inputMode="numeric" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.billing_code))} />
        </TaxField>
        <TaxField id="umkm-ntpn" label="NTPN" hint="Nomor bukti di tanda terima setoran." error={errors.ntpn?.message}>
          <Input id="umkm-ntpn" {...register('ntpn')} className={cn('h-9 text-[13px] uppercase tabular-nums', fieldErrorClass(errors.ntpn))} />
        </TaxField>
      </div>
      <TaxField id="umkm-payment-note" label="Catatan" error={errors.note?.message}>
        <Textarea id="umkm-payment-note" {...register('note')} rows={2} className="resize-none text-[13px]" />
      </TaxField>
    </TaxDialog>
  )
}
