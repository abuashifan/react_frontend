import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, todayInputValue } from '@/lib/utils'
import type { Tax } from '@/types/tax.types'
import { useTaxMutations } from '@/modules/settings/hooks/useTaxes'

const taxSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100, 'Maksimal 100 karakter.'),
  rate: z.number().min(0, 'Tarif tidak boleh negatif.').max(100, 'Maksimal 100%.'),
  effective_from: z.string().min(1, 'Tanggal wajib diisi.'),
})
type TaxFormValues = z.infer<typeof taxSchema>

const LABEL_CLASS = 'text-[11px] font-semibold uppercase tracking-wide text-[#64748b]'

interface TaxDialogProps {
  open: boolean
  onClose: () => void
  /** Diisi = tambah tarif baru untuk pajak itu; null = buat pajak baru. */
  tax: Tax | null
}

export function TaxDialog({ open, onClose, tax }: TaxDialogProps) {
  const { toast } = useToast()
  const { create, addRate } = useTaxMutations()
  const { register, control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<TaxFormValues>({ resolver: zodResolver(taxSchema) })

  useEffect(() => {
    if (open) reset({ name: tax?.name ?? '', rate: 0, effective_from: todayInputValue() })
  }, [open, reset, tax])

  const submit = handleSubmit(async ({ name, ...rate }) => {
    try {
      if (tax) await addRate.mutateAsync({ id: tax.id, payload: rate })
      else await create.mutateAsync({ name, ...rate })
      toast.success(tax ? `Tarif baru ${tax.name} disimpan.` : `${name} ditambahkan.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan tarif pajak.'))
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[420px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">{tax ? `Tarif Baru ${tax.name}` : 'Tambah Jenis PPN'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(event) => { event.stopPropagation(); void submit(event) }} noValidate>
          <div className="grid gap-3 p-4">
            {!tax && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="tax-name" className={LABEL_CLASS}>Nama</Label>
                <Input id="tax-name" {...register('name')} placeholder="Mis. PPN Besaran Tertentu" className={cn('h-9 text-[13px]', fieldErrorClass(errors.name))} />
                <FieldError message={errors.name?.message} />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <Label htmlFor="tax-rate" className={LABEL_CLASS}>{tax?.method === 'margin_included' ? 'Tarif (%)' : 'Tarif dari harga jual (%)'}</Label>
              <Controller
                control={control}
                name="rate"
                render={({ field }) => (
                  <AmountInput id="tax-rate" value={field.value ?? 0} onChange={(value) => field.onChange(Number(value) || 0)} decimals={4} className="h-9 w-full rounded-md border border-input px-3 text-right text-[13px] tabular-nums" />
                )}
              />
              <FieldError message={errors.rate?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="tax-effective-from" className={LABEL_CLASS}>Mulai berlaku</Label>
              <Input id="tax-effective-from" type="date" {...register('effective_from')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.effective_from))} />
              <FieldError message={errors.effective_from?.message} />
              <p className="text-[11px] text-[#64748b]">Dokumen bertanggal sebelum ini tetap memakai tarif lama.</p>
            </div>
          </div>
          <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Batal</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Menyimpan...' : 'Simpan'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
