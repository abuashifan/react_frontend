import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, todayInputValue } from '@/lib/utils'
import { useRemoveTaxFiling, useSaveTaxFiling } from '../hooks/useTaxCalendar'
import { taskPeriod } from '../lib/taxCalendar'
import type { TaxCalendarItem, TaxFilingKind } from '../types/taxCalendar.types'
import { TaxDialog, TaxField } from './TaxDialog'

const SPT_NAMES: Record<TaxFilingKind, string> = { spt_unifikasi: 'SPT Masa PPh Unifikasi', spt_21: 'SPT Masa PPh 21', ppn: 'SPT Masa PPN', spt_tahunan: 'SPT Tahunan PPh' }

const schema = z.object({
  filed_on: z.string().min(1, 'Tanggal wajib diisi.').refine((value) => value <= todayInputValue(), 'Tidak boleh lewat dari hari ini.'),
  receipt_number: z.string().max(60, 'Maksimal 60 huruf.'),
  note: z.string().max(500, 'Maksimal 500 huruf.'),
})

interface TaxFilingDialogProps {
  item: TaxCalendarItem & { type: TaxFilingKind }
  /** PPh masa ini yang menurut Finlite belum disetor. */
  unpaid: number
  onClose: () => void
}

/** Menandai SPT yang sudah dilaporkan di Coretax, supaya tenggatnya tidak diingatkan lagi. */
export function TaxFilingDialog({ item, unpaid, onClose }: TaxFilingDialogProps) {
  const { toast } = useToast()
  const save = useSaveTaxFiling(item.type, item.period)
  const remove = useRemoveTaxFiling(item.type, item.period)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { filed_on: item.filing?.filed_on ?? todayInputValue(), receipt_number: item.filing?.receipt_number ?? '', note: item.filing?.note ?? '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ filed_on: values.filed_on, receipt_number: values.receipt_number.trim() || null, note: values.note.trim() || null })
      toast.success('Ditandai sudah dilaporkan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan.'))
    }
  })

  const removeMark = async () => {
    try {
      await remove.mutateAsync()
      toast.success('Tanda sudah lapor dihapus.')
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menghapus tanda.'))
    }
  }

  return (
    <TaxDialog title={`${SPT_NAMES[item.type]} ${taskPeriod(item)}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting || remove.isPending} submitLabel="Simpan">
      <p className="text-[13px] text-[#475569]">Finlite tidak mengirim laporan pajak. Laporkan dulu di Coretax, lalu tandai di sini.</p>
      {!item.filing && unpaid > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          {item.type === 'ppn'
            ? `Menurut catatan Finlite ada PPN kurang bayar ${formatCurrency(unpaid)}. PPN disetor sebelum SPT-nya dilaporkan. Catat pembayarannya di Kas & Bank > Pembayaran Lainnya.`
            : `Masih ada PPh ${formatCurrency(unpaid)} yang setorannya belum dicatat untuk masa ini. Pajaknya disetor dulu sebelum SPT-nya dilaporkan.`}
        </p>
      )}
      <TaxField id="tax-filed-on" label="Tanggal lapor" error={errors.filed_on?.message}>
        <Input id="tax-filed-on" type="date" max={todayInputValue()} {...register('filed_on')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.filed_on))} />
      </TaxField>
      <TaxField id="tax-filing-number" label="Nomor bukti lapor" hint="Tertulis di bukti penerimaan dari Coretax. Boleh diisi nanti." error={errors.receipt_number?.message}>
        <Input id="tax-filing-number" {...register('receipt_number')} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.receipt_number))} />
      </TaxField>
      <TaxField id="tax-filing-note" label="Catatan" error={errors.note?.message}>
        <Textarea id="tax-filing-note" {...register('note')} rows={2} className="resize-none text-[13px]" />
      </TaxField>
      {item.filing && (
        <button type="button" disabled={remove.isPending} onClick={() => void removeMark()} className="justify-self-start text-[13px] text-red-600 hover:underline disabled:opacity-60">
          Hapus tanda sudah lapor
        </button>
      )}
    </TaxDialog>
  )
}
