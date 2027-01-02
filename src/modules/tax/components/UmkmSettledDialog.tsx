import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FieldError } from '@/components/shared/form/FieldError'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency } from '@/lib/utils'
import { useSettleUmkmMonths } from '../hooks/useUmkmTax'
import { formatPeriod } from '../lib/taxFormat'
import { umkmSettledSchema, type UmkmSettledFormValues } from '../schemas/umkmTaxSchema'
import type { UmkmMonthSummary, UmkmSettledMonth } from '../types/umkmTax.types'
import { TaxDialog, amountClass } from './TaxDialog'

/** Yang berubah saja: centang baru, angka yang diganti, atau tanda yang dihapus (jumlah null). */
function changedMonths(values: UmkmSettledFormValues['months'], months: UmkmMonthSummary[]): UmkmSettledMonth[] {
  return values.flatMap((value, index): UmkmSettledMonth[] => {
    const month = months[index]
    const settled = month.status === 'settled'
    const note = value.note.trim() || null
    if (!value.checked) return settled ? [{ period: value.period, amount: null, note: null }] : []
    return settled && value.amount === month.paid && note === month.settled_note ? [] : [{ period: value.period, amount: value.amount, note }]
  })
}

interface Props {
  year: number
  /** Bulan yang masih menunggu, dan yang sudah ditandai. */
  months: UmkmMonthSummary[]
  /** Langsung tercentang, untuk dialog dari halaman satu bulan. */
  preselected?: boolean
  onClose: () => void
}

/** Menandai bulan yang PPh finalnya sudah dibayar dan dicatat sebelum memakai menu Pajak, supaya tidak diposting lagi. */
export function UmkmSettledDialog({ year, months, preselected = false, onClose }: Props) {
  const { toast } = useToast()
  const settle = useSettleUmkmMonths(year)
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<UmkmSettledFormValues>({
    resolver: zodResolver(umkmSettledSchema),
    defaultValues: {
      months: months.map((month) => ({
        period: month.period,
        checked: preselected || month.status === 'settled',
        amount: month.status === 'settled' ? month.paid : month.due,
        note: month.settled_note ?? '',
      })),
    },
  })
  const values = useWatch({ control, name: 'months' })

  const submit = handleSubmit(async (form) => {
    try {
      await settle.mutateAsync(changedMonths(form.months, months))
      toast.success('Tanda sudah dibayar disimpan.')
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan tanda sudah dibayar.'))
    }
  })

  return (
    <TaxDialog title={`Sudah Dibayar Sebelumnya ${year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan" submitDisabled={changedMonths(values, months).length === 0} wide>
      <div className="space-y-2 text-[12px] text-[#64748b]">
        <p>Centang bulan yang PPh finalnya sudah dibayar sebelum memakai menu Pajak. Cocokkan jumlahnya dengan bukti setor. Hapus centang untuk membatalkan tandanya.</p>
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
          Tanda ini tidak membuat jurnal. Pakai hanya bila pembayarannya sudah dicatat di Finlite, misalnya lewat Pembayaran Lainnya, atau sudah masuk saldo awal. Bila belum dicatat, pakai Posting PPh lalu Catat Setoran.
        </p>
      </div>
      <ul className="divide-y divide-[#f1f5f9]">
        {months.map((month, index) => {
          const name = formatPeriod(month.period)
          const error = errors.months?.[index]
          return (
            <li key={month.period} className="grid gap-2 py-3 text-[13px] sm:grid-cols-[1fr_150px_170px] sm:items-start sm:gap-3">
              <label className="flex items-start gap-2 text-[#24323a]">
                <input type="checkbox" {...register(`months.${index}.checked`)} className="mt-0.5 h-4 w-4 accent-[#5c9ead]" />
                <span>
                  {name}
                  <span className="block text-[12px] tabular-nums text-[#64748b]">Hitungan Finlite {formatCurrency(month.due)}</span>
                </span>
              </label>
              {values[index].checked && (
                <>
                  <div>
                    <Controller control={control} name={`months.${index}.amount`} render={({ field }) => (
                      <AmountInput id={`umkm-settled-${month.period}`} aria-label={`Jumlah dibayar ${name}`} value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
                    )} />
                    <FieldError message={error?.amount?.message} />
                  </div>
                  <div>
                    <Input aria-label={`NTPN atau catatan ${name}`} placeholder="NTPN (boleh kosong)" {...register(`months.${index}.note`)} className="h-9 text-[13px]" />
                    <FieldError message={error?.note?.message} />
                  </div>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </TaxDialog>
  )
}
