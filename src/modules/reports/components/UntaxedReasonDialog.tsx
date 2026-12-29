import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldError } from '@/components/shared/form/FieldError'
import { UNTAXED_REASON_MAX, UntaxedReasonInput } from '@/components/shared/document/UntaxedReasonInput'
import { useSalesInvoiceMutations } from '@/modules/sales/hooks/useSalesInvoiceList'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { useToast } from '@/hooks/useToast'

const schema = z.object({ untaxed_reason: z.string().max(UNTAXED_REASON_MAX, `Alasan maksimal ${UNTAXED_REASON_MAX} huruf`) })
type FormValues = z.infer<typeof schema>

interface UntaxedReasonDialogProps {
  invoice: { id: number; number: string; untaxed_reason: string | null }
  onClose: () => void
}

/** Mengisi alasan tanpa PPN dari laporan; angka fakturnya tidak berubah. */
export function UntaxedReasonDialog({ invoice, onClose }: UntaxedReasonDialogProps) {
  const { toast } = useToast()
  const { updateUntaxedReason } = useSalesInvoiceMutations()
  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { untaxed_reason: invoice.untaxed_reason ?? '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await updateUntaxedReason.mutateAsync({ id: invoice.id, reason: values.untaxed_reason.trim() || null })
      toast.success(`Alasan untuk ${invoice.number} disimpan.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan alasan.'))
    }
  })

  return (
    <Dialog open onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[460px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">Alasan Tanpa PPN {invoice.number}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} noValidate>
          <div className="grid gap-3 p-4">
            <p className="text-[13px] text-[#475569]">Hanya catatan penjelasan. Angka faktur dan jurnalnya tidak berubah.</p>
            <Controller
              control={control}
              name="untaxed_reason"
              render={({ field }) => <UntaxedReasonInput id="report-untaxed-reason" value={field.value} onChange={field.onChange} disabled={isSubmitting} />}
            />
            <FieldError message={errors.untaxed_reason?.message} />
          </div>
          <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Batal</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Menyimpan...' : 'Simpan Alasan'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
