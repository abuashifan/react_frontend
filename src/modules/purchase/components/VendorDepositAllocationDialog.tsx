import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, formatCurrency, formatDate, toDateInputValue, todayInputValue } from '@/lib/utils'
import { vendorDepositApi } from '../services/vendorDepositApi'
import { vendorBillApi } from '../services/vendorBillApi'
import { useVendorDepositMutations } from '../hooks/useVendorDepositList'

interface Candidate {
  id: number
  number: string
  date: string | null
  /** Sisa uang muka (mode tagihan) atau sisa tagihan (mode uang muka). */
  remaining: number
}

type VendorDepositAllocationDialogProps = {
  open: boolean
  onClose: () => void
} & (
  | { mode: 'bill'; bill: { id: number; number: string; date?: string | null; vendor_id: number; balance_due: number; purchase_order_id?: number | null } }
  | { mode: 'deposit'; deposit: { id: number; number: string; date?: string | null; vendor_id: number; remaining_amount: number } }
)

/**
 * Menghubungkan uang muka pemasok ke tagihan pembelian (endpoint allocate-to-bill).
 *
 * Mode `bill` dibuka dari Faktur Pembelian yang belum lunas dan menampilkan uang muka pemasok yang masih
 * bersisa; mode `deposit` dibuka dari Uang Muka Pemasok dan menampilkan tagihan pemasok yang belum lunas.
 * Jumlah dibatasi sisa uang muka dan sisa tagihan; backend memeriksa ulang. Tidak ada kas yang bergerak:
 * kasnya sudah dicatat saat uang muka dibayarkan.
 */
export function VendorDepositAllocationDialog(props: VendorDepositAllocationDialogProps) {
  const { open, onClose } = props
  const { toast } = useToast()
  const { allocate } = useVendorDepositMutations()
  const isBillMode = props.mode === 'bill'
  const vendorId = isBillMode ? props.bill.vendor_id : props.deposit.vendor_id
  const ownRemaining = isBillMode ? props.bill.balance_due : props.deposit.remaining_amount
  const ownNumber = isBillMode ? props.bill.number : props.deposit.number
  const ownDate = isBillMode ? props.bill.date : props.deposit.date

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [amount, setAmount] = useState<number>(0)
  const [date, setDate] = useState(todayInputValue())

  const { data: candidates, isLoading } = useQuery({
    queryKey: ['purchase', 'deposit-allocation', props.mode, isBillMode ? props.bill.id : props.deposit.id],
    enabled: open,
    queryFn: async (): Promise<Candidate[]> => {
      if (props.mode === 'bill') {
        const res = await vendorDepositApi.available({ vendor_id: vendorId, purchase_order_id: props.bill.purchase_order_id ?? null, vendor_bill_id: props.bill.id })
        return res.data.deposits.map((deposit) => ({
          id: deposit.id,
          number: deposit.deposit_number,
          date: deposit.deposit_date,
          remaining: Number(deposit.remaining_amount),
        }))
      }
      const res = await vendorBillApi.list({ page: 1, per_page: 50, vendor_id: vendorId, status: 'posted,partially_paid' })
      return res.data
        .filter((bill) => Number(bill.balance_due) > 0)
        .map((bill) => ({ id: bill.id, number: bill.bill_number, date: bill.bill_date ?? null, remaining: Number(bill.balance_due) }))
    },
  })

  const selected = candidates?.find((candidate) => candidate.id === selectedId) ?? null
  const maxAmount = selected ? Math.min(selected.remaining, ownRemaining) : 0
  const amountError = selected && amount > maxAmount + 0.0001 ? `Maksimal ${formatCurrency(maxAmount)}.` : null

  // Uang muka baru bisa dipakai setelah uangnya ada dan tagihannya terbit (backend memeriksa hal yang sama).
  const earliestDate = (candidate: Candidate | null) => [ownDate, candidate?.date].filter((value): value is string => !!value).map((value) => toDateInputValue(value)).sort().at(-1) ?? ''
  const minDate = earliestDate(selected)
  const dateError = selected && date && date < minDate ? `Paling awal ${formatDate(minDate)}, setelah uang muka dan tagihannya ada.` : null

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
    const depositId = isBillMode ? selected.id : props.deposit.id
    const billId = isBillMode ? props.bill.id : selected.id
    try {
      await allocate.mutateAsync({ depositId, billId, payload: { amount, allocation_date: date } })
      const depositNumber = isBillMode ? selected.number : ownNumber
      const billNumber = isBillMode ? ownNumber : selected.number
      toast.success(`Uang muka ${depositNumber} sebesar ${formatCurrency(amount)} dipakai untuk ${billNumber}.`)
      close()
    } catch (allocateError) {
      toast.error(getApiErrorMessage(allocateError, 'Gagal memakai uang muka.'))
    }
  }

  const title = isBillMode ? `Pakai Uang Muka untuk ${ownNumber}` : `Alokasikan ${ownNumber} ke Tagihan`
  const listLabel = isBillMode ? 'Uang muka pemasok yang masih tersisa' : 'Tagihan pemasok yang belum lunas'
  const emptyText = isBillMode ? 'Pemasok ini tidak punya uang muka yang tersisa.' : 'Pemasok ini tidak punya tagihan yang belum lunas.'

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !allocate.isPending && close()}>
      <DialogContent aria-describedby={undefined} className="flex max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[560px] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-shrink-0 border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">{title}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 text-[12px]">
          <p className="text-[#64748b]">
            {isBillMode ? 'Sisa tagihan ini' : 'Sisa uang muka ini'}:{' '}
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
                        <span className="block truncate text-[#64748b]">{formatDate(candidate.date)}</span>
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
            {allocate.isPending ? 'Memproses...' : isBillMode ? 'Pakai Uang Muka' : 'Alokasikan'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
