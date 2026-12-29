import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, formatCurrency, formatDate, toDateInputValue, todayInputValue } from '@/lib/utils'
import { customerDepositApi } from '../services/customerDepositApi'
import { salesInvoiceApi } from '../services/salesInvoiceApi'
import { useCustomerDepositMutations } from '../hooks/useCustomerDepositList'

interface Candidate {
  id: number
  number: string
  date: string | null
  /** Sisa uang muka (mode faktur) atau sisa tagihan (mode uang muka). */
  remaining: number
  note?: string | null
}

type DepositAllocationDialogProps = {
  open: boolean
  onClose: () => void
} & (
  | { mode: 'invoice'; invoice: { id: number; number: string; date?: string | null; customer_id: number; balance_due: number } }
  | { mode: 'deposit'; deposit: { id: number; number: string; date?: string | null; customer_id: number; remaining_amount: number } }
)

/**
 * Menghubungkan uang muka pelanggan ke faktur penjualan (endpoint allocate-to-invoice).
 *
 * Mode `invoice` dibuka dari Faktur Penjualan yang belum lunas dan menampilkan uang muka
 * pelanggan yang masih bersisa; mode `deposit` dibuka dari Uang Muka dan menampilkan faktur
 * pelanggan yang belum lunas. Jumlah dibatasi sisa uang muka dan sisa tagihan; backend
 * memeriksa ulang dan mencatat jurnal alokasi pada tanggal yang dipilih.
 */
export function DepositAllocationDialog(props: DepositAllocationDialogProps) {
  const { open, onClose } = props
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { allocate } = useCustomerDepositMutations()
  const isInvoiceMode = props.mode === 'invoice'
  const customerId = isInvoiceMode ? props.invoice.customer_id : props.deposit.customer_id
  const ownRemaining = isInvoiceMode ? props.invoice.balance_due : props.deposit.remaining_amount
  const ownNumber = isInvoiceMode ? props.invoice.number : props.deposit.number
  const ownDate = isInvoiceMode ? props.invoice.date : props.deposit.date

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [amount, setAmount] = useState<number>(0)
  const [date, setDate] = useState(todayInputValue())

  const { data: candidates, isLoading } = useQuery({
    queryKey: ['sales', 'deposit-allocation', props.mode, isInvoiceMode ? props.invoice.id : props.deposit.id],
    enabled: open,
    queryFn: async (): Promise<Candidate[]> => {
      if (props.mode === 'invoice') {
        const res = await customerDepositApi.listAvailable(customerId, props.invoice.id)
        return res.data.deposits.map((deposit) => ({
          id: deposit.id,
          number: deposit.deposit_number,
          date: deposit.deposit_date,
          remaining: Number(deposit.remaining_amount),
          note: deposit.sales_order_number ? `Pesanan ${deposit.sales_order_number}` : null,
        }))
      }
      const res = await salesInvoiceApi.list({ page: 1, per_page: 50, customer_id: customerId, status: 'posted,partially_paid' })
      return res.data
        .filter((invoice) => Number(invoice.balance_due) > 0)
        .map((invoice) => ({ id: invoice.id, number: invoice.number, date: invoice.date ?? null, remaining: Number(invoice.balance_due) }))
    },
  })

  const selected = candidates?.find((candidate) => candidate.id === selectedId) ?? null
  const maxAmount = selected ? Math.min(selected.remaining, ownRemaining) : 0
  const amountError = selected && amount > maxAmount + 0.0001 ? `Maksimal ${formatCurrency(maxAmount)}.` : null

  // Uang muka baru bisa dipakai setelah uangnya ada dan fakturnya terbit (backend memeriksa hal yang sama).
  const earliestDate = (candidate: Candidate | null) => [ownDate, candidate?.date].filter((value): value is string => !!value).map((value) => toDateInputValue(value)).sort().at(-1) ?? ''
  const minDate = earliestDate(selected)
  const dateError = selected && date && date < minDate ? `Paling awal ${formatDate(minDate)}, setelah uang muka dan fakturnya ada.` : null

  const choose = (candidate: Candidate) => {
    setSelectedId(candidate.id)
    if (date < earliestDate(candidate)) setDate(earliestDate(candidate))
    setAmount(Math.min(candidate.remaining, ownRemaining))
  }

  const close = () => {
    setSelectedId(null)
    setAmount(0)
    setDate(todayInputValue())
    onClose()
  }

  const submit = async () => {
    if (!selected || amount <= 0 || amountError || dateError) return
    const depositId = isInvoiceMode ? selected.id : props.deposit.id
    const invoiceId = isInvoiceMode ? props.invoice.id : selected.id
    try {
      await allocate.mutateAsync({
        depositId,
        invoiceId,
        payload: { amount, allocation_date: date, ...(isInvoiceMode ? { source_context: 'sales_invoice' as const } : {}) },
      })
      // Faktur, uang muka, dan laporan piutang ikut berubah.
      await queryClient.invalidateQueries({ predicate: (query) => ['sales', 'reports'].includes(String(query.queryKey[0])) })
      const depositNumber = isInvoiceMode ? selected.number : ownNumber
      const invoiceNumber = isInvoiceMode ? ownNumber : selected.number
      toast.success(`Uang muka ${depositNumber} sebesar ${formatCurrency(amount)} dipakai untuk ${invoiceNumber}.`)
      close()
    } catch (allocateError) {
      toast.error(getApiErrorMessage(allocateError, 'Gagal memakai uang muka.'))
    }
  }

  const title = isInvoiceMode ? `Pakai Uang Muka untuk ${ownNumber}` : `Alokasikan ${ownNumber} ke Faktur`
  const listLabel = isInvoiceMode ? 'Uang muka pelanggan yang masih tersisa' : 'Faktur pelanggan yang belum lunas'
  const emptyText = isInvoiceMode ? 'Pelanggan ini tidak punya uang muka yang tersisa.' : 'Pelanggan ini tidak punya faktur yang belum lunas.'

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !allocate.isPending && close()}>
      <DialogContent aria-describedby={undefined} className="flex max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[560px] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-shrink-0 border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">{title}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 text-[12px]">
          <p className="text-[#64748b]">
            {isInvoiceMode ? 'Sisa tagihan faktur ini' : 'Sisa uang muka ini'}:{' '}
            <span className="font-semibold tabular-nums text-[#24323a]">{formatCurrency(ownRemaining)}</span>
          </p>

          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">{listLabel}</p>
            <div role="radiogroup" aria-label={listLabel} className="max-h-[220px] overflow-y-auto rounded-md border border-[#e2e8f0]">
              {isLoading ? (
                <p className="px-3 py-6 text-center text-[#64748b]">Memuat...</p>
              ) : !candidates || candidates.length === 0 ? (
                <p className="px-3 py-6 text-center text-[#64748b]">{emptyText}</p>
              ) : (
                candidates.map((candidate) => {
                  const isSelected = candidate.id === selectedId
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => choose(candidate)}
                      className={cn(
                        'flex w-full items-center gap-3 border-b border-[#f1f5f9] px-3 py-2 text-left last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5c9ead]/40',
                        isSelected ? 'bg-[#eff9fb]' : 'hover:bg-[#f8fafc]',
                      )}
                    >
                      <span aria-hidden="true" className={cn('h-3.5 w-3.5 flex-shrink-0 rounded-full border', isSelected ? 'border-[#5c9ead] bg-[#5c9ead] ring-2 ring-inset ring-white' : 'border-[#cbd5e1]')} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-[#24323a]">{candidate.number}</span>
                        <span className="block truncate text-[#64748b]">
                          {formatDate(candidate.date)}
                          {candidate.note ? ` · ${candidate.note}` : ''}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[10px] uppercase text-[#94a3b8]">Sisa</span>
                        <span className="tabular-nums font-semibold text-[#24323a]">{formatCurrency(candidate.remaining)}</span>
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {selected && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jumlah dipakai</span>
                <AmountInput value={amount} onChange={(value) => setAmount(Number(value) || 0)} ariaLabel="Jumlah dipakai" className="h-9 text-right tabular-nums" />
                {amountError ? <span className="text-[11px] text-red-500">{amountError}</span> : <span className="text-[11px] text-[#94a3b8]">Maksimal {formatCurrency(maxAmount)}</span>}
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal</span>
                <Input type="date" min={minDate || undefined} value={date} onChange={(event) => setDate(event.target.value)} className="h-9" />
                {dateError && <span className="text-[11px] text-red-500">{dateError}</span>}
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-shrink-0 items-center justify-end gap-2 border-t border-[#d9e2e5] px-4 py-2.5">
          <Button type="button" variant="outline" onClick={close} disabled={allocate.isPending} className="h-8 px-4 text-[13px]">
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => void submit()}
            disabled={!selected || amount <= 0 || !!amountError || !date || !!dateError || allocate.isPending}
            className="h-8 bg-[#5c9ead] px-4 text-[13px] hover:bg-[#4a8593]"
          >
            {allocate.isPending ? 'Memproses...' : isInvoiceMode ? 'Pakai Uang Muka' : 'Alokasikan'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
