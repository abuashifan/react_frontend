import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import type { DepositAllocationRow, DepositRefundRow } from '@/types/deposit.types'

interface DepositUsageSectionProps {
  /** Sebutan dokumen yang memakai uang muka, mis. "faktur" atau "tagihan". */
  documentWord: string
  allocations: DepositAllocationRow[]
  refunds: DepositRefundRow[]
  canCancelAllocation: boolean
  canCancelRefund: boolean
  onCancelAllocation: (allocationId: number, reason: string) => Promise<unknown>
  onCancelRefund: (refundId: number, reason: string) => Promise<unknown>
}

type Target = { kind: 'allocation'; row: DepositAllocationRow } | { kind: 'refund'; row: DepositRefundRow }

/**
 * Riwayat pemakaian satu uang muka: dipakai di faktur/tagihan mana saja dan refund yang sudah dicatat.
 * Tiap baris bisa dibatalkan sendiri dengan alasan, tanpa membatalkan uang mukanya.
 */
export function DepositUsageSection({ documentWord, allocations, refunds, canCancelAllocation, canCancelRefund, onCancelAllocation, onCancelRefund }: DepositUsageSectionProps) {
  const { toast } = useToast()
  const [target, setTarget] = useState<Target | null>(null)
  const [busy, setBusy] = useState(false)

  if (allocations.length === 0 && refunds.length === 0) return null

  const rows: { target: Target; title: string; detail: string; canCancel: boolean }[] = [
    ...allocations.map((row) => ({
      target: { kind: 'allocation' as const, row },
      title: `Dipakai untuk ${row.document_number ?? documentWord}`,
      detail: formatDate(row.date),
      canCancel: canCancelAllocation,
    })),
    ...refunds.map((row) => ({
      target: { kind: 'refund' as const, row },
      title: 'Refund',
      detail: [formatDate(row.date), row.cash_bank_account_name].filter(Boolean).join(' · '),
      canCancel: canCancelRefund,
    })),
  ]

  const confirm = async (reason: string) => {
    if (!target) return
    setBusy(true)
    try {
      if (target.kind === 'allocation') await onCancelAllocation(target.row.id, reason)
      else await onCancelRefund(target.row.id, reason)
      toast.success(target.kind === 'allocation' ? 'Pemakaian uang muka dibatalkan.' : 'Refund dibatalkan.')
      setTarget(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal membatalkan.'))
    } finally {
      setBusy(false)
    }
  }

  const amount = target ? formatCurrency(target.row.amount) : ''
  const isAllocation = target?.kind === 'allocation'
  const documentNumber = target?.kind === 'allocation' ? (target.row.document_number ?? documentWord) : ''

  return (
    <section className="rounded-lg border border-[#d9e2e5] bg-white p-4" aria-label="Pemakaian uang muka">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemakaian Uang Muka</h3>
      <ul className="mt-2 divide-y divide-[#eef2f3]">
        {rows.map((row) => (
          <li key={`${row.target.kind}-${row.target.row.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
            <div className="min-w-0">
              <p className="font-medium text-[#24323a]">{row.title}</p>
              <p className="text-[#64748b]">{row.detail}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular-nums font-medium text-[#24323a]">{formatCurrency(row.target.row.amount)}</span>
              {row.canCancel && (
                <Button type="button" variant="outline" size="sm" onClick={() => setTarget(row.target)}>
                  {row.target.kind === 'allocation' ? 'Batal Pakai' : 'Batalkan Refund'}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <VoidConfirmDialog
        isOpen={target !== null}
        onClose={() => setTarget(null)}
        onConfirm={(reason) => void confirm(reason)}
        documentNumber={documentNumber}
        isLoading={busy}
        title={isAllocation ? 'Batalkan Pemakaian Uang Muka' : 'Batalkan Refund'}
        description={
          isAllocation
            ? `Uang muka ${amount} tidak lagi dipakai untuk ${documentNumber}. Sisa uang muka dan sisa ${documentWord} itu kembali bertambah.`
            : `Refund ${amount} dibatalkan dan jumlahnya kembali menjadi sisa uang muka.`
        }
        warning="Jurnal lama tetap tersimpan sebagai jejak audit."
        reasonLabel="Alasan pembatalan"
        reasonPlaceholder="Masukkan alasan pembatalan..."
        confirmLabel={isAllocation ? 'Batalkan Pemakaian' : 'Batalkan Refund'}
        loadingLabel="Membatalkan..."
      />
    </section>
  )
}
