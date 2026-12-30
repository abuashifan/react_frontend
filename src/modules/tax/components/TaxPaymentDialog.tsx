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
import { taxPaymentSchema, type TaxPaymentFormValues } from '../schemas/taxPaymentSchema'
import type { TaxPaymentPayload } from '../types/umkmTax.types'
import { amountClass, TaxDialog, TaxField } from './TaxDialog'

interface TaxPaymentDialogProps {
  title: string
  /** Masa pajak, YYYY-MM. */
  period: string
  remaining: number
  note?: string
  onPay: (payload: TaxPaymentPayload) => Promise<unknown>
  onClose: () => void
}

/** Mencatat setoran yang sudah dibayar lewat bank atau Coretax. */
export function TaxPaymentDialog({ title, period, remaining, note, onPay, onClose }: TaxPaymentDialogProps) {
  const { toast } = useToast()
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<TaxPaymentFormValues>({
    resolver: zodResolver(taxPaymentSchema(remaining, period)),
    defaultValues: { payment_date: todayInputValue(), amount: remaining, billing_code: '', ntpn: '', note: '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await onPay({ ...values, billing_code: values.billing_code || null, ntpn: values.ntpn.toUpperCase() || null, note: values.note.trim() || null })
      toast.success(`Setoran ${formatCurrency(values.amount)} dicatat.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal mencatat setoran.'))
    }
  })

  return (
    <TaxDialog title={title} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan Setoran">
      <p className="text-[13px] text-[#475569]">
        Finlite hanya mencatat. Bayar dulu lewat Coretax atau bank, lalu catat di sini. Sisa yang belum disetor{' '}
        <span className="font-semibold tabular-nums text-[#24323a]">{formatCurrency(remaining)}</span>. {note}
      </p>
      <TaxField id="tax-payment-date" label="Tanggal setor" error={errors.payment_date?.message}>
        <Input id="tax-payment-date" type="date" min={`${period}-01`} {...register('payment_date')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.payment_date))} />
      </TaxField>
      <TaxField id="tax-payment-account" label="Dibayar dari">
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
      <TaxField id="tax-payment-amount" label="Jumlah setoran" error={errors.amount?.message}>
        <Controller control={control} name="amount" render={({ field }) => (
          <AmountInput id="tax-payment-amount" value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
        )} />
      </TaxField>
      <div className="grid gap-4 sm:grid-cols-2">
        <TaxField id="tax-payment-billing" label="Kode billing" error={errors.billing_code?.message}>
          <Input id="tax-payment-billing" {...register('billing_code')} inputMode="numeric" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.billing_code))} />
        </TaxField>
        <TaxField id="tax-payment-ntpn" label="NTPN" hint="Nomor bukti di tanda terima setoran." error={errors.ntpn?.message}>
          <Input id="tax-payment-ntpn" {...register('ntpn')} className={cn('h-9 text-[13px] uppercase tabular-nums', fieldErrorClass(errors.ntpn))} />
        </TaxField>
      </div>
      <TaxField id="tax-payment-note" label="Catatan" error={errors.note?.message}>
        <Textarea id="tax-payment-note" {...register('note')} rows={2} className="resize-none text-[13px]" />
      </TaxField>
    </TaxDialog>
  )
}
