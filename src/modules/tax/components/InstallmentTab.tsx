import { useState } from 'react'
import { FormSection } from '@/components/shared/form/FormSection'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { usePayInstallment, useVoidCorporatePayment } from '../hooks/useCorporateTax'
import { INSTALLMENT_STATUS } from '../lib/corporateTax'
import { formatPeriod } from '../lib/taxFormat'
import type { CorporateYear, InstallmentMonth } from '../types/corporateTax.types'
import type { TaxPayment } from '../types/umkmTax.types'
import { NextInstallmentSteps } from './CorporateCalculationSteps'
import { InstallmentSettingsDialog } from './CorporateDialogs'
import { TaxPaymentDialog } from './TaxPaymentDialog'
import { TaxPaymentList, VoidTaxPaymentDialog } from './TaxPaymentList'

/** Angsuran PPh 25 tahun ini per bulan, dan besarnya untuk tahun depan. */
export function InstallmentTab({ data }: { data: CorporateYear }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState<InstallmentMonth | null>(null)
  const [voiding, setVoiding] = useState<TaxPayment | null>(null)
  const voidPayment = useVoidCorporatePayment()
  const canApprove = can('tax.corporate.approve')
  const { months, from_month, is_filed } = data.installments
  const payments = months.flatMap((month) => month.payments.map((payment) => ({ ...payment, label: formatPeriod(month.period) })))
  const today = new Date().toISOString().slice(0, 10)
  const switchMonth = formatPeriod(`${data.year}-${String(from_month).padStart(2, '0')}`)

  const confirmVoid = async (id: number, reason: string) => {
    try {
      await voidPayment.mutateAsync({ id, reason })
      toast.success('Catatan setoran dibatalkan.')
      setVoiding(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal membatalkan setoran.'))
    }
  }

  return (
    <div className="space-y-4">
      <FormSection title={`Angsuran PPh 25 Tahun ${data.year}`} columns={1}>
        <p className="text-[12px] text-[#64748b]">
          PPh 25 adalah cicilan bulanan PPh Badan. Besarnya dihitung dari pajak tahun {data.year - 1}, dan semua yang disetor mengurangi pajak akhir tahun {data.year}. {' '}
          {from_month > 1 && `Sebelum ${switchMonth} besarnya sama dengan Desember ${data.year - 1}, karena SPT Tahunan ${data.year - 1} ${is_filed ? 'dilaporkan di bulan itu' : 'belum ditandai lapor di Kalender Pajak'}.`}
        </p>
        {months.some((month) => month.status === 'unknown') && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
            Sebagian angsuran belum diketahui, karena PPh Badan tahun sebelumnya belum diposting di Finlite. Isi dari SPT Tahunan lewat Atur Angsuran.
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
                <th className="py-2 pr-3 font-semibold">Bulan</th>
                <th className="py-2 pr-4 text-right font-semibold">Angsuran</th>
                <th className="py-2 pr-4 text-right font-semibold">Sudah Disetor</th>
                <th className="py-2 pr-4 font-semibold">Batas Setor</th>
                <th className="py-2 pr-4 font-semibold">Status</th>
                {canApprove && <th className="py-2"><span className="sr-only">Aksi</span></th>}
              </tr>
            </thead>
            <tbody>
              {months.map((month) => {
                const status = INSTALLMENT_STATUS[month.status]
                return (
                  <tr key={month.period} className="border-b border-[#f1f5f9] text-[#24323a]">
                    <td className="whitespace-nowrap py-2 pr-3">{formatPeriod(month.period)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{month.amount === null ? '-' : formatCurrency(month.amount)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.paid)}</td>
                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{month.amount ? formatDate(month.due_date) : '-'}</td>
                    <td className="py-2 pr-4">
                      <span className={cn('whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium', status.className)}>{status.label}</span>
                      {month.remaining > 0 && month.due_date < today && <span className="ml-1 whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">Lewat tenggat</span>}
                    </td>
                    {canApprove && (
                      <td className="py-2 text-right">
                        {month.remaining > 0 && <Button type="button" variant="outline" size="sm" className="h-8 whitespace-nowrap text-[12px]" aria-label={`Catat setoran PPh 25 ${formatPeriod(month.period)}`} onClick={() => setPaying(month)}>Catat Setoran</Button>}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {can('tax.corporate.edit') && (
          <div className="flex justify-end">
            <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setEditing(true)}>Atur Angsuran</Button>
          </div>
        )}
      </FormSection>

      {payments.length > 0 && (
        <FormSection title="Setoran PPh 25" columns={1}>
          <TaxPaymentList payments={payments} onVoid={canApprove ? setVoiding : undefined} />
        </FormSection>
      )}

      <FormSection title={`Perkiraan Angsuran Tahun ${data.year + 1}`} columns={1}>
        <NextInstallmentSteps data={data} />
        <p className="text-[12px] text-[#64748b]">Dipakai otomatis untuk tahun {data.year + 1} setelah PPh Badan {data.year} diposting. Kantor pajak bisa menetapkan angka lain bila keadaan usaha berubah (UU PPh Pasal 25 ayat 6).</p>
      </FormSection>

      {editing && <InstallmentSettingsDialog data={data} onClose={() => setEditing(false)} />}
      {paying && <InstallmentPayment month={paying} onClose={() => setPaying(null)} />}
      <VoidTaxPaymentDialog payment={voiding} onClose={() => setVoiding(null)} onConfirm={(id, reason) => void confirmVoid(id, reason)} isLoading={voidPayment.isPending} />
    </div>
  )
}

function InstallmentPayment({ month, onClose }: { month: InstallmentMonth; onClose: () => void }) {
  const pay = usePayInstallment(month.period)
  return <TaxPaymentDialog title={`Catat Setoran PPh 25 ${formatPeriod(month.period)}`} period={month.period} remaining={month.remaining} onPay={pay.mutateAsync} onClose={onClose} />
}
