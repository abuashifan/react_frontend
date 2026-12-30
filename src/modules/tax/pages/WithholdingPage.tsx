import { useState } from 'react'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatTaxRate } from '@/lib/tax'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { CoretaxExportDialog } from '../components/CoretaxExportDialog'
import { TaxPaymentDialog } from '../components/TaxPaymentDialog'
import { TaxPaymentList, VoidTaxPaymentDialog } from '../components/TaxPaymentList'
import { WithholdingProofDialog } from '../components/WithholdingProofDialog'
import { usePayWithholding, useVoidWithholdingPayment, useWithholdingYear } from '../hooks/useWithholding'
import { formatPeriod } from '../lib/taxFormat'
import { WITHHOLDING_LABELS } from '../lib/withholding'
import type { TaxPayment } from '../types/umkmTax.types'
import type { WithholdingObligation, WithholdingSlip, WithholdingYear } from '../types/withholding.types'

const thisYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, index) => thisYear - index)
const TABS = [{ key: 'made', label: 'Kita Memotong' }, { key: 'received', label: 'Dipotong Pelanggan' }] as const
type TabKey = (typeof TABS)[number]['key']

const HEAD = 'border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]'

/** Bukti potong PPh 23 dan 4(2): yang kita potong dan harus disetor, dan yang dipotong pelanggan. */
export default function WithholdingPage() {
  const [year, setYear] = useState(thisYear)
  const [tab, setTab] = useState<TabKey>('made')
  const { data, isLoading, isError } = useWithholdingYear(year)
  const result = data?.data

  return (
    <WorkspaceLayout
      title="Bukti Potong PPh"
      breadcrumb={[{ label: 'Pajak' }, { label: 'Bukti Potong PPh' }]}
      action={(
        <select aria-label="Tahun pajak" value={year} onChange={(event) => setYear(Number(event.target.value))} className="h-9 rounded-md border border-input bg-background px-3 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring">
          {YEARS.map((value) => <option key={value} value={value}>Tahun {value}</option>)}
        </select>
      )}
    >
      <div className="space-y-4">
        <div role="tablist" aria-label="Arah pemotongan" className="flex flex-wrap gap-2">
          {TABS.map(({ key, label }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', tab === key ? 'bg-[#5c9ead] text-white' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]')}>{label}</button>
          ))}
        </div>
        {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
        {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat bukti potong. Muat ulang halaman.</div>}
        {result && (tab === 'made' ? <MadeTab data={result} /> : <ReceivedTab data={result} />)}
      </div>
    </WorkspaceLayout>
  )
}

function MadeTab({ data }: { data: WithholdingYear }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const [paying, setPaying] = useState<WithholdingObligation | null>(null)
  const [exporting, setExporting] = useState<string | null>(null)
  const [voiding, setVoiding] = useState<TaxPayment | null>(null)
  const voidPayment = useVoidWithholdingPayment()
  const canApprove = can('tax.withholding.approve')
  const pendingPeriods = [...new Set(data.made.filter((slip) => !slip.proof_number).map((slip) => slip.period))].sort().reverse()
  const payments = data.obligations.flatMap((item) => item.payments)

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
    <>
      <FormSection title={`Yang Harus Disetor ${data.year}`} columns={1}>
        {data.obligations.length === 0 ? <p className="text-[13px] text-[#64748b]">Belum ada PPh yang dipotong di tahun ini.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className={HEAD}>
                  <th className="py-2 pr-3 font-semibold">Bulan</th>
                  <th className="py-2 pr-3 font-semibold">Jenis</th>
                  <th className="py-2 pr-4 text-right font-semibold">Dipotong</th>
                  <th className="py-2 pr-4 text-right font-semibold">Disetor</th>
                  <th className="py-2 pr-4 text-right font-semibold">Sisa</th>
                  <th className="py-2 pr-4 font-semibold">Batas Setor</th>
                  <th className="py-2"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {data.obligations.map((item) => (
                  <tr key={`${item.period}-${item.tax_type}`} className="border-b border-[#f1f5f9] text-[#24323a]">
                    <td className="whitespace-nowrap py-2 pr-3">{formatPeriod(item.period)}</td>
                    <td className="py-2 pr-3">{WITHHOLDING_LABELS[item.tax_type]} <span className="text-[12px] text-[#64748b]">({item.count} bukti)</span></td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(item.due)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(item.paid)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {formatCurrency(item.remaining)}
                      {item.overpaid > 0 && <span className="block text-[12px] text-amber-700">Lebih setor {formatCurrency(item.overpaid)}</span>}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{item.remaining > 0 ? formatDate(item.due_date) : '-'}</td>
                    <td className="py-2 text-right">
                      {canApprove && item.remaining > 0 && <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setPaying(item)}>Catat Setoran</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-[12px] text-[#64748b]">
          Disetor paling lambat tanggal 15 bulan berikutnya. Sabtu, Minggu, libur nasional, dan cuti bersama yang tercatat di Finlite sudah digeser ke hari kerja berikutnya. Setelah menyetor, pemotongannya dilaporkan di Coretax.
          {data.obligations.some((item) => item.overpaid > 0) && ' Lebih setor terjadi bila Kas Keluar dibatalkan setelah pajaknya disetor. Tanyakan ke konsultan pajak cara memakainya.'}
        </p>
      </FormSection>

      <FormSection title="Daftar Bukti Potong" columns={1}>
        {(data.company_issues.length > 0 || data.made.some((slip) => slip.issues.length > 0)) && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
            <p className="font-semibold">Lengkapi dulu sebelum membuat bukti potong di Coretax</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {data.company_issues.map((issue) => <li key={issue}>{issue}</li>)}
              {data.made.some((slip) => slip.issues.length > 0) && <li>{data.made.filter((slip) => slip.issues.length > 0).length} bukti potong datanya perlu dicek. Sebabnya tertulis di barisnya.</li>}
            </ul>
          </div>
        )}
        {pendingPeriods.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#475569]">
            <span>Buat berkas untuk Coretax:</span>
            {pendingPeriods.map((period) => <Button key={period} type="button" variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setExporting(period)}>{formatPeriod(period)}</Button>)}
          </div>
        )}
        <SlipTable slips={data.made} received={false} />
      </FormSection>

      {payments.length > 0 && (
        <FormSection title="Setoran" columns={1}>
          <TaxPaymentList payments={payments} onVoid={canApprove ? setVoiding : undefined} />
        </FormSection>
      )}

      {exporting && <CoretaxExportDialog period={exporting} onClose={() => setExporting(null)} />}
      {paying && <PayDialog item={paying} onClose={() => setPaying(null)} />}
      <VoidTaxPaymentDialog payment={voiding} onClose={() => setVoiding(null)} onConfirm={(id, reason) => void confirmVoid(id, reason)} isLoading={voidPayment.isPending} />
    </>
  )
}

function PayDialog({ item, onClose }: { item: WithholdingObligation; onClose: () => void }) {
  const pay = usePayWithholding(item.period, item.tax_type)
  return <TaxPaymentDialog title={`Catat Setoran ${WITHHOLDING_LABELS[item.tax_type]} ${formatPeriod(item.period)}`} period={item.period} remaining={item.remaining} onPay={pay.mutateAsync} onClose={onClose} />
}

function ReceivedTab({ data }: { data: WithholdingYear }) {
  const total = (type: WithholdingSlip['tax_type']) => data.received.filter((slip) => slip.tax_type === type).reduce((sum, slip) => sum + slip.tax_amount, 0)
  const missing = data.received.filter((slip) => !slip.proof_number)

  return (
    <>
      <FormSection title={`Dipotong Pelanggan ${data.year}`} columns={1}>
        <dl className="grid gap-3 text-[13px] sm:grid-cols-3">
          <Summary label="PPh 23" value={formatCurrency(total('pph_23'))} hint="Mengurangi PPh tahunan bila buktinya ada" />
          <Summary label="PPh 4(2)" value={formatCurrency(total('pph_4_2'))} hint="Final, tidak dihitung lagi di akhir tahun" />
          <Summary label="Bukti belum diterima" value={`${missing.length} bukti`} hint={missing.length > 0 ? `Senilai ${formatCurrency(missing.reduce((sum, slip) => sum + slip.tax_amount, 0))}. Minta ke pelanggannya.` : 'Semua sudah bernomor'} />
        </dl>
      </FormSection>
      <FormSection title="Daftar Bukti Potong" columns={1}>
        <SlipTable slips={data.received} received />
      </FormSection>
    </>
  )
}

function Summary({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div>
      <dt className="text-[12px] text-[#64748b]">{label}</dt>
      <dd className="font-semibold tabular-nums text-[#24323a]">{value}</dd>
      <dd className="text-[12px] text-[#64748b]">{hint}</dd>
    </div>
  )
}

function SlipTable({ slips, received }: { slips: WithholdingSlip[]; received: boolean }) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const [editing, setEditing] = useState<WithholdingSlip | null>(null)
  if (slips.length === 0) {
    return (
      <EmptyState
        title="Belum ada bukti potong"
        description={received
          ? 'Terisi otomatis saat Penerimaan Penjualan yang memuat PPh dipotong pelanggan diposting.'
          : 'Terisi otomatis saat Kas Keluar yang memotong PPh diposting.'}
      />
    )
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-[13px]">
          <thead>
            <tr className={HEAD}>
              <th className="py-2 pr-3 font-semibold">Tanggal</th>
              <th className="py-2 pr-3 font-semibold">{received ? 'Pelanggan' : 'Penerima'}</th>
              <th className="py-2 pr-3 font-semibold">Jenis</th>
              <th className="py-2 pr-4 text-right font-semibold">Dasar</th>
              <th className="py-2 pr-4 text-right font-semibold">PPh</th>
              <th className="py-2 pr-3 font-semibold">Dokumen</th>
              <th className="py-2 font-semibold">Nomor Bukti</th>
            </tr>
          </thead>
          <tbody>
            {slips.map((slip) => (
              <tr key={slip.id} className="border-b border-[#f1f5f9] align-top text-[#24323a]">
                <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{formatDate(slip.withheld_on)}</td>
                <td className="py-2 pr-3">{slip.contact_name}{!received && <span className="block text-[12px] tabular-nums text-[#64748b]">{slip.contact_tax_number ?? 'Tanpa NPWP'}</span>}{slip.issues.map((issue) => <span key={issue} className="block max-w-[260px] text-[12px] text-amber-700">{issue}</span>)}</td>
                <td className="py-2 pr-3">{WITHHOLDING_LABELS[slip.tax_type]} {formatTaxRate(slip.rate)}<span className="block text-[12px] text-[#64748b]">{slip.name}</span></td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(slip.base_amount)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(slip.tax_amount)}</td>
                <td className="py-2 pr-3">
                  <button type="button" className="whitespace-nowrap text-[#5c9ead] hover:underline" onClick={() => openRecordTab({ label: slip.source_number, path: received ? `/sales/receipts/${slip.source_id}` : `/cash-bank/cash-payments/${slip.source_id}` })}>{slip.source_number}</button>
                </td>
                <td className="py-2">
                  <span className={cn('tabular-nums', !slip.proof_number && 'text-amber-700')}>{slip.proof_number ?? (received ? 'Belum diterima' : 'Belum dibuat')}</span>
                  {can('tax.withholding.edit') && <button type="button" className="ml-2 text-[12px] text-[#5c9ead] hover:underline" aria-label={`Isi nomor bukti ${slip.source_number}`} onClick={() => setEditing(slip)}>{slip.proof_number ? 'Ubah' : 'Isi nomor'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && <WithholdingProofDialog slip={editing} received={received} onClose={() => setEditing(null)} />}
    </>
  )
}
