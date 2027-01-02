import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, todayInputValue } from '@/lib/utils'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { usePostPayroll } from '../hooks/usePayrollTax'
import { JOURNAL_LABELS } from '../lib/payrollTax'
import { formatPeriod, minusCurrency } from '../lib/taxFormat'
import { payrollPostSchema, type PayrollPostFormValues } from '../schemas/payrollTaxSchema'
import type { PayrollMonth } from '../types/payrollTax.types'
import { selectClass, TaxDialog, TaxField } from './TaxDialog'
import { TaxStepList } from './TaxSteps'

/** Tanggal terakhir bulan itu, atau hari ini bila bulannya masih berjalan. */
function defaultDate(period: string): string {
  const [year, month] = period.split('-').map(Number)
  const end = `${period}-${new Date(year, month, 0).getDate()}`
  const today = todayInputValue()
  return today.startsWith(period) ? today : end
}

/** Mengunci gaji sebulan dan memilih jurnal yang dibuat. */
export function PayrollPostDialog({ month, onClose }: { month: PayrollMonth; onClose: () => void }) {
  const { toast } = useToast()
  const post = usePostPayroll(month.period)
  const last = month.last_journal
  const { register, control, handleSubmit, setValue, setError, formState: { errors, isSubmitting } } = useForm<PayrollPostFormValues>({
    resolver: zodResolver(payrollPostSchema(month.period)),
    defaultValues: { journal_mode: last?.journal_mode ?? 'full', credit_source: last?.credit_account_id && !last.is_cash_bank ? 'payable' : 'cash', credit_account_id: last?.credit_account_id ?? undefined, journal_date: defaultDate(month.period) },
  })
  const [mode, source] = useWatch({ control, name: ['journal_mode', 'credit_source'] })

  const submit = handleSubmit(async (values) => {
    try {
      await post.mutateAsync({ journal_mode: values.journal_mode, credit_account_id: values.journal_mode === 'full' ? values.credit_account_id ?? null : null, journal_date: values.journal_mode === 'none' ? null : values.journal_date })
      toast.success(`Gaji ${formatPeriod(month.period)} diposting.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal memposting gaji.'))
    }
  })

  return (
    <TaxDialog title={`Posting Gaji ${formatPeriod(month.period)}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Posting">
      <p className="text-[13px] text-[#475569]">Setelah diposting, gaji bulan ini tidak bisa diubah kecuali postingnya dibatalkan.</p>
      <TaxField id="payroll-journal-mode" label="Yang dijurnal" hint={JOURNAL_LABELS[mode].hint}>
        <select id="payroll-journal-mode" {...register('journal_mode')} className={selectClass}>
          {Object.entries(JOURNAL_LABELS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </TaxField>
      {mode === 'full' && (
        <>
          <TaxStepList steps={[
            { label: 'Beban gaji', detail: 'Termasuk tunjangan, bonus, dan tunjangan pajak.', amount: formatCurrency(month.cash) },
            month.tax < 0 ? { label: 'Utang PPh 21 berkurang', detail: 'Karena kelebihan potong dikembalikan.', amount: formatCurrency(-month.tax) } : { label: 'Utang PPh 21', amount: minusCurrency(month.tax) },
            ...(month.deductions > 0 ? [{ label: 'Utang potongan gaji', detail: 'Sampai disetorkan ke BPJS, dana pensiun, atau lembaga zakat.', amount: minusCurrency(month.deductions) }] : []),
            { label: 'Gaji bersih', amount: formatCurrency(month.net_pay), strong: true },
          ]} />
          <TaxField id="payroll-credit-source" label="Gaji bersihnya">
            <select id="payroll-credit-source" {...register('credit_source', { onChange: () => setValue('credit_account_id', undefined) })} className={selectClass}>
              <option value="cash">Sudah dibayar dari kas atau bank</option>
              <option value="payable">Dicatat sebagai utang, dibayar nanti</option>
            </select>
          </TaxField>
          <TaxField id="payroll-credit-account" label={source === 'cash' ? 'Dibayar dari' : 'Akun utang gaji'} hint={source === 'payable' ? 'Saat dibayar, catat di Pembayaran Lainnya dengan akun utang ini.' : undefined}>
            <Controller control={control} name="credit_account_id" render={({ field }) => (
              <SearchableSelect
                key={source}
                cacheKey="coa"
                value={field.value ?? null}
                onChange={(value) => field.onChange(value ?? undefined)}
                onSearch={(query) => coaApi.search(query, source === 'cash' ? { is_cash_bank: true, is_active: true } : { account_type: 'liability', is_active: true })}
                selectedOptions={last?.credit_account_id && last.credit_account_name ? [{ value: last.credit_account_id, label: last.credit_account_name }] : undefined}
                placeholder="Pilih akun..."
                error={errors.credit_account_id?.message}
              />
            )} />
          </TaxField>
        </>
      )}
      {mode !== 'none' && (
        <TaxField id="payroll-journal-date" label="Tanggal jurnal" error={errors.journal_date?.message}>
          <Input id="payroll-journal-date" type="date" {...register('journal_date')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.journal_date))} />
        </TaxField>
      )}
      {mode === 'full' && <p className="text-[12px] text-[#64748b]">Premi asuransi dan natura hanya dipakai menghitung pajak, jadi tidak ikut dijurnal. Catat saat membayarnya.</p>}
    </TaxDialog>
  )
}
