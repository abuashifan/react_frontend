import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { TaxPayment } from '../types/umkmTax.types'

interface TaxPaymentListProps {
  /** `label` ditulis di depan tanggalnya, mis. masa pajaknya. */
  payments: (TaxPayment & { label?: string })[]
  /** Kosong = pengguna tidak berhak membatalkan setoran. */
  onVoid?: (payment: TaxPayment) => void
}

/** Setoran pajak yang sudah dicatat, dengan nomor buktinya. */
export function TaxPaymentList({ payments, onVoid }: TaxPaymentListProps) {
  return (
    <ul className="divide-y divide-[#f1f5f9] text-[13px]">
      {payments.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
          <span className="text-[#24323a]">
            {item.label && `${item.label}: `}<span className="tabular-nums">{formatDate(item.payment_date)}</span> dari {item.cash_bank_account_name ?? '-'}
            <span className="block text-[12px] tabular-nums text-[#64748b]">
              {[item.ntpn ? `NTPN ${item.ntpn}` : 'NTPN belum diisi', item.billing_code && `Kode billing ${item.billing_code}`, item.note].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="font-medium tabular-nums text-[#24323a]">{formatCurrency(item.amount)}</span>
            {onVoid && <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => onVoid(item)}>Batalkan</Button>}
          </span>
        </li>
      ))}
    </ul>
  )
}

interface VoidTaxPaymentDialogProps {
  payment: TaxPayment | null
  onClose: () => void
  onConfirm: (id: number, reason: string) => void
  isLoading: boolean
}

export function VoidTaxPaymentDialog({ payment, onClose, onConfirm, isLoading }: VoidTaxPaymentDialogProps) {
  return (
    <VoidConfirmDialog
      isOpen={payment !== null}
      onClose={onClose}
      onConfirm={(reason) => payment && onConfirm(payment.id, reason)}
      documentNumber={`catatan setoran ${formatCurrency(payment?.amount)}`}
      title="Batalkan Setoran"
      warning="Hanya catatan di Finlite yang dibatalkan. Uang yang sudah disetor ke negara tidak ikut kembali."
      reasonLabel="Alasan"
      reasonPlaceholder="Tulis alasannya..."
      confirmLabel="Batalkan Setoran"
      loadingLabel="Membatalkan..."
      isLoading={isLoading}
    />
  )
}
