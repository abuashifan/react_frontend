import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass } from '@/lib/utils'
import { useSavePayrollLine } from '../hooks/usePayrollTax'
import { KIND_LABELS } from '../lib/payrollTax'
import { formatPeriod } from '../lib/taxFormat'
import { payrollLineSchema, type PayrollLineFormValues } from '../schemas/payrollTaxSchema'
import type { EmployeeKind, PayrollRow } from '../types/payrollTax.types'
import { amountClass, TaxDialog, TaxField } from './TaxDialog'

type AmountName = Exclude<keyof PayrollLineFormValues, 'days'>
type Field = [name: AmountName, label: string, hint?: string]

const INCOME: Record<'employee' | 'daily' | 'non_employee', Field[]> = {
  employee: [
    ['salary', 'Gaji pokok'], ['allowance', 'Tunjangan dan lembur', 'Yang dibayar tunai.'], ['bonus', 'Bonus atau THR'],
    ['insurance', 'Premi dibayar perusahaan', 'JKK, JKM, dan BPJS Kesehatan bagian perusahaan. Ikut dihitung pajaknya, tetapi tidak dibayarkan ke karyawan.'], ['in_kind', 'Natura', 'Nilai barang atau fasilitas yang kena pajak.'],
  ],
  daily: [['salary', 'Jumlah upah', 'Seluruh upah yang dibayar bulan ini.']],
  non_employee: [['salary', 'Jumlah imbalan', 'Seluruh pembayaran bulan ini, sebelum dipotong pajak.'], ['excluded_amount', 'Bahan atau upah orang lain', 'Bagian imbalan untuk beli bahan atau membayar orang lain. Isi hanya bila ada kontrak dan buktinya.']],
}
const PENSION: Field[] = [['pension', 'Iuran pensiun atau JHT', 'Hanya bagian yang dipotong dari gaji karyawan.'], ['zakat', 'Zakat lewat perusahaan']]
const OTHER: Field = ['other_deduction', 'Potongan lain', 'Misalnya BPJS Kesehatan bagian karyawan. Mengurangi gaji bersih, tetapi tidak mengurangi pajak.']

interface PayrollLineDialogProps {
  period: string
  employee: { id: number; name: string; kind: EmployeeKind }
  /** Kosong = belum ada di daftar gaji bulan ini. */
  row?: PayrollRow
  onClose: () => void
}

/** Gaji satu orang untuk satu bulan. Pajaknya dihitung setelah disimpan. */
export function PayrollLineDialog({ period, employee, row, onClose }: PayrollLineDialogProps) {
  const { toast } = useToast()
  const save = useSavePayrollLine(period, employee.id)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<PayrollLineFormValues>({
    resolver: zodResolver(payrollLineSchema),
    defaultValues: {
      salary: row?.salary ?? 0, allowance: row?.allowance ?? 0, bonus: row?.bonus ?? 0, insurance: row?.insurance ?? 0, in_kind: row?.in_kind ?? 0, pension: row?.pension ?? 0, zakat: row?.zakat ?? 0,
      other_deduction: row?.other_deduction ?? 0, excluded_amount: row?.excluded_amount ?? 0, days: row?.days ?? (employee.kind === 'daily' ? 1 : 0),
    },
  })
  const regular = employee.kind === 'permanent' || employee.kind === 'monthly'

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success(`Gaji ${employee.name} disimpan.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan gaji.'))
    }
  })
  const fields = (list: Field[]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {list.map(([name, label, hint]) => (
        <TaxField key={name} id={`payroll-${name}`} label={label} hint={hint} error={errors[name]?.message}>
          <Controller control={control} name={name} render={({ field }) => <AmountInput id={`payroll-${name}`} value={field.value} onChange={field.onChange} decimals={2} blankOnZero={false} className={amountClass} />} />
        </TaxField>
      ))}
      {list === INCOME.daily && (
        <TaxField id="payroll-days" label="Jumlah hari kerja" hint="Pajaknya mengikuti rata-rata upah sehari." error={errors.days?.message}>
          <Input id="payroll-days" type="number" min={1} max={31} {...register('days', { valueAsNumber: true })} className={cn('h-9 text-right text-[13px] tabular-nums', fieldErrorClass(errors.days))} />
        </TaxField>
      )}
    </div>
  )

  return (
    <TaxDialog title={`Gaji ${employee.name}, ${formatPeriod(period)}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan dan Hitung" wide>
      <p className="text-[12px] text-[#64748b]">{KIND_LABELS[employee.kind]}. Pajaknya dihitung otomatis setelah disimpan.</p>
      {fields(regular ? INCOME.employee : INCOME[employee.kind as 'daily' | 'non_employee'])}
      <div className="grid gap-4 border-t border-[#d9e2e5] pt-4">
        <p className="text-[13px] font-semibold text-[#24323a]">Dipotong dari gaji</p>
        {fields(regular ? [...PENSION, OTHER] : [OTHER])}
      </div>
    </TaxDialog>
  )
}
