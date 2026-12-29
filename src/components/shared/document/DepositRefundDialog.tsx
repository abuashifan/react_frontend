import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FieldError } from '@/components/shared/form/FieldError'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, formatDate, toDateInputValue, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import type { DepositRefundPayload } from '@/types/deposit.types'

interface DepositRefundDialogProps {
  open: boolean
  onClose: () => void
  /** `out` = uang kembali ke pelanggan. `in` = uang kembali dari pemasok. */
  direction: 'out' | 'in'
  deposit: {
    number: string
    date: string
    remaining_amount: number
    cash_bank_account_id: number
    cash_bank_account?: { id: number; code: string; name: string }
  }
  onSubmit: (payload: DepositRefundPayload) => Promise<unknown>
}

function buildSchema(remaining: number, depositDate: string) {
  return z.object({
    refund_date: z
      .string()
      .min(1, 'Tanggal wajib diisi.')
      .refine((value) => value >= depositDate, `Tidak boleh sebelum tanggal uang muka (${formatDate(depositDate)}).`),
    cash_bank_account_id: z.number({ message: 'Akun kas/bank wajib dipilih.' }),
    amount: z.number().positive('Isi jumlah lebih dari 0.').max(remaining + 0.004, `Maksimal ${formatCurrency(remaining)}.`),
    reason: z.string(),
  })
}

type RefundFormValues = z.infer<ReturnType<typeof buildSchema>>

const LABEL_CLASS = 'text-[11px] font-semibold uppercase tracking-wide text-[#64748b]'

/**
 * Mengembalikan sisa uang muka yang belum dipakai. Tanggalnya tanggal uang benar-benar keluar/masuk, dan
 * akun kas/bank bawaannya akun yang dulu menerima/membayar uang muka itu.
 */
export function DepositRefundDialog({ open, onClose, direction, deposit, onSubmit }: DepositRefundDialogProps) {
  const { toast } = useToast()
  const out = direction === 'out'
  const depositDate = toDateInputValue(deposit.date)
  const { register, control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<RefundFormValues>({
    resolver: zodResolver(buildSchema(deposit.remaining_amount, depositDate)),
  })

  useEffect(() => {
    if (!open) return
    const today = todayInputValue()
    reset({
      refund_date: today < depositDate ? depositDate : today,
      cash_bank_account_id: deposit.cash_bank_account_id,
      amount: deposit.remaining_amount,
      reason: '',
    })
  }, [open, reset, depositDate, deposit.cash_bank_account_id, deposit.remaining_amount])

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit({ ...values, reason: values.reason.trim() || null })
      toast.success(`Refund ${deposit.number} sebesar ${formatCurrency(values.amount)} dicatat.`)
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal mencatat refund.'))
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[460px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">Refund Uang Muka {deposit.number}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(event) => { event.stopPropagation(); void submit(event) }} noValidate>
          <div className="grid gap-3 p-4">
            <p className="text-[13px] text-[#475569]">
              {out ? 'Catat sisa uang muka yang dikembalikan ke pelanggan.' : 'Catat sisa uang muka yang dikembalikan pemasok.'} Sisa saat ini{' '}
              <span className="font-semibold tabular-nums text-[#24323a]">{formatCurrency(deposit.remaining_amount)}</span>.
            </p>
            <div className="flex flex-col gap-1">
              <Label htmlFor="deposit-refund-date" className={LABEL_CLASS}>{out ? 'Tanggal uang keluar' : 'Tanggal uang masuk'}</Label>
              <Input id="deposit-refund-date" type="date" min={depositDate} {...register('refund_date')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.refund_date))} />
              <FieldError message={errors.refund_date?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className={LABEL_CLASS}>Akun Kas/Bank</Label>
              <Controller
                control={control}
                name="cash_bank_account_id"
                render={({ field }) => (
                  <SearchableSelect
                    cacheKey="coa"
                    value={field.value ?? null}
                    onChange={(value) => field.onChange(value ?? undefined)}
                    onSearch={(query) => coaApi.search(query, { is_cash_bank: true, is_active: true })}
                    placeholder="Pilih akun kas atau bank..."
                    error={errors.cash_bank_account_id?.message}
                    selectedOptions={deposit.cash_bank_account ? [{ value: deposit.cash_bank_account.id, label: deposit.cash_bank_account.name, sublabel: deposit.cash_bank_account.code }] : []}
                  />
                )}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="deposit-refund-amount" className={LABEL_CLASS}>Jumlah refund</Label>
              <Controller
                control={control}
                name="amount"
                render={({ field }) => (
                  <AmountInput id="deposit-refund-amount" value={field.value ?? 0} onChange={(value) => field.onChange(Number(value) || 0)} decimals={2} blankOnZero={false} className="h-9 w-full rounded-md border border-input px-3 text-right text-[13px] tabular-nums" />
                )}
              />
              <FieldError message={errors.amount?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="deposit-refund-reason" className={LABEL_CLASS}>Catatan</Label>
              <Textarea id="deposit-refund-reason" {...register('reason')} rows={2} className="resize-none text-[13px]" placeholder="Mis. pesanan batal" />
            </div>
          </div>
          <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Batal</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Menyimpan...' : 'Simpan Refund'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
