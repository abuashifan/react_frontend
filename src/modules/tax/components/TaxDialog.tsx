import type { FormEventHandler, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldError } from '@/components/shared/form/FieldError'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** Gaya isian uang di dialog modul Pajak. */
export const amountClass = 'h-9 w-full rounded-md border border-input px-3 text-right text-[13px] tabular-nums'

/** Gaya pilihan di dialog modul Pajak. */
export const selectClass = 'h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring'

interface TaxDialogProps {
  title: string
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  isSubmitting: boolean
  submitLabel: string
  submitDisabled?: boolean
  cancelLabel?: string
  wide?: boolean
  children: ReactNode
}

/** Kerangka dialog isian modul Pajak: judul, isi yang bisa digulir, lalu Batal dan Simpan. */
export function TaxDialog({ title, onClose, onSubmit, isSubmitting, submitLabel, submitDisabled, cancelLabel = 'Batal', wide, children }: TaxDialogProps) {
  return (
    <Dialog open onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent aria-describedby={undefined} className={cn('max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] gap-0 overflow-y-auto p-0', wide ? 'max-w-[640px]' : 'max-w-[480px]')}>
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="min-w-0">
          <div className="grid grid-cols-1 gap-4 p-4">{children}</div>
          <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>{cancelLabel}</Button>
            <Button type="submit" disabled={isSubmitting || submitDisabled}>{isSubmitting ? 'Menyimpan...' : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface TaxFieldProps {
  id: string
  label: string
  hint?: ReactNode
  error?: string
  children: ReactNode
}

export function TaxField({ id, label, hint, error, children }: TaxFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">{label}</Label>
      {children}
      {hint && <p className="text-[12px] text-[#64748b]">{hint}</p>}
      <FieldError message={error} />
    </div>
  )
}
