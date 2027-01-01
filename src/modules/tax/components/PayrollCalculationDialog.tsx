import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatCurrency } from '@/lib/utils'
import { KIND_LABELS, PAY_LABELS, payrollSource, payrollSteps } from '../lib/payrollTax'
import { formatPeriod, minusCurrency } from '../lib/taxFormat'
import type { PayrollRow } from '../types/payrollTax.types'
import { TaxStepList } from './TaxSteps'

/** Dari mana PPh 21 dan gaji bersih seseorang berasal. */
export function PayrollCalculationDialog({ period, row, onClose }: { period: string; row: PayrollRow; onClose: () => void }) {
  const regular = row.kind === 'permanent' || row.kind === 'monthly'
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[640px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">Hitungan {row.name}, {formatPeriod(period)}</DialogTitle>
        </DialogHeader>
        <div className="min-w-0 space-y-4 p-4">
          <p className="text-[12px] text-[#64748b]">
            {KIND_LABELS[row.kind]}{regular && `, status ${row.ptkp_status}`}.
            {row.is_final && ' Ini bulan terakhir pajaknya dihitung di tahun ini, jadi pajaknya dihitung untuk setahun lalu dikurangi yang sudah dipotong.'}
          </p>
          <TaxStepList steps={payrollSteps(row)} />
          <p className="text-[12px] text-[#64748b]">Dasar: {payrollSource(row)}</p>
          <div className="border-t border-[#d9e2e5] pt-3">
            <p className="text-[13px] font-semibold text-[#24323a]">Yang diterima orangnya</p>
            <TaxStepList steps={[
              { label: 'Dibayar tunai', detail: `${PAY_LABELS[row.kind]}${regular ? ', tunjangan, dan bonus' : ''}${row.tax_allowance > 0 ? ', termasuk tunjangan pajak' : ''}.`, amount: formatCurrency(row.cash) },
              row.tax < 0 ? { label: 'Ditambah kelebihan pajak yang dikembalikan', amount: formatCurrency(-row.tax) } : { label: 'Dikurangi PPh 21', amount: minusCurrency(row.tax) },
              ...(row.deductions > 0 ? [{ label: 'Dikurangi potongan lain', detail: regular ? 'Iuran pensiun atau JHT, zakat, dan potongan lain.' : undefined, amount: minusCurrency(row.deductions) }] : []),
              { label: 'Diterima bersih', amount: formatCurrency(row.net_pay), strong: true },
            ]} />
          </div>
        </div>
        <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
          <Button type="button" variant="outline" onClick={onClose}>Tutup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
