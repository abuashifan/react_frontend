import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass } from '@/lib/utils'
import { useSaveWithholdingProof } from '../hooks/useWithholding'
import type { WithholdingSlip } from '../types/withholding.types'
import { TaxDialog, TaxField } from './TaxDialog'

const schema = z.object({ proof_number: z.string().max(60, 'Maksimal 60 huruf.'), proof_date: z.string() })

interface WithholdingProofDialogProps {
  slip: WithholdingSlip
  received: boolean
  onClose: () => void
}

/** Nomor resmi bukti potong. Mengosongkannya berarti buktinya belum ada atau dibatalkan. */
export function WithholdingProofDialog({ slip, received, onClose }: WithholdingProofDialogProps) {
  const { toast } = useToast()
  const save = useSaveWithholdingProof()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { proof_number: slip.proof_number ?? '', proof_date: slip.proof_date ?? '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: slip.id, payload: { proof_number: values.proof_number.trim() || null, proof_date: values.proof_date || null } })
      toast.success('Nomor bukti potong disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan nomor bukti potong.'))
    }
  })

  return (
    <TaxDialog title={`Bukti Potong ${slip.source_number}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <p className="text-[13px] text-[#475569]">
        {received
          ? `Salin nomornya dari bukti potong yang diberikan ${slip.contact_name}.`
          : 'Buat bukti potongnya di Coretax, lalu salin nomornya ke sini. Setelah bernomor, Kas Keluar ini tidak bisa dibatalkan sebelum buktinya dibatalkan di Coretax dan nomornya dikosongkan.'}
      </p>
      <TaxField id="proof-number" label="Nomor bukti potong" error={errors.proof_number?.message}>
        <Input id="proof-number" {...register('proof_number')} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.proof_number))} />
      </TaxField>
      <TaxField id="proof-date" label="Tanggal bukti potong" error={errors.proof_date?.message}>
        <Input id="proof-date" type="date" {...register('proof_date')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.proof_date))} />
      </TaxField>
    </TaxDialog>
  )
}
