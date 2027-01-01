import { useState } from 'react'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { cn, formatDate } from '@/lib/utils'
import { TaxFilingDialog } from '../components/TaxFilingDialog'
import { TaxPaymentDialog } from '../components/TaxPaymentDialog'
import { TaxPaymentList } from '../components/TaxPaymentList'
import { useTaxCalendar, useTaxReminders } from '../hooks/useTaxCalendar'
import { usePayCorporateYear, usePayInstallment } from '../hooks/useCorporateTax'
import { usePayPayroll } from '../hooks/usePayrollTax'
import { usePayUmkmMonth } from '../hooks/useUmkmTax'
import { usePayWithholding } from '../hooks/useWithholding'
import { DEPOSIT_LABELS, differenceText, isFiling, taskAmount, taskHint, taskLabel, taskPeriod, taskStatus } from '../lib/taxCalendar'
import { formatPeriod } from '../lib/taxFormat'
import type { TaxCalendar, TaxCalendarItem, TaxDepositType } from '../types/taxCalendar.types'

const thisYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, index) => thisYear - index)

/** Kalender Pajak: yang harus disetor dan dilaporkan, dengan tenggat dan statusnya. */
export default function TaxCalendarPage() {
  const [year, setYear] = useState(thisYear)
  const { data, isLoading, isError } = useTaxCalendar(year)
  const reminders = useTaxReminders().data?.data ?? []
  const calendar = data?.data

  return (
    <WorkspaceLayout
      title="Kalender Pajak"
      breadcrumb={[{ label: 'Pajak' }, { label: 'Kalender Pajak' }]}
      action={(
        <select aria-label="Tahun pajak" value={year} onChange={(event) => setYear(Number(event.target.value))} className="h-9 rounded-md border border-input bg-background px-3 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring">
          {YEARS.map((value) => <option key={value} value={value}>Tahun {value}</option>)}
        </select>
      )}
    >
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat kalender pajak. Muat ulang halaman.</div>}
      {calendar && (
        <div className="space-y-4">
          {!calendar.profile_complete && <ProfileNotice />}
          {reminders.length > 0 && (
            <FormSection title="Perlu Dikerjakan Sekarang" columns={1}>
              <TaskTable items={reminders} caption="Yang tenggatnya sudah lewat atau tinggal dua minggu" />
            </FormSection>
          )}
          <FormSection title={`Kewajiban Pajak ${calendar.year}`} columns={1}>
            {calendar.items.length === 0
              ? <EmptyState title="Belum ada kewajiban pajak" description="Terisi otomatis dari PPh final UMKM, PPh Badan, PPh 21 karyawan, PPh yang kita potong, dan PPN perusahaan PKP." />
              : <TaskTable items={[...calendar.items].reverse()} caption={`Kewajiban pajak ${calendar.year}`} />}
            <Notes calendar={calendar} />
          </FormSection>
          {calendar.payments.length > 0 && <Payments calendar={calendar} />}
        </div>
      )}
    </WorkspaceLayout>
  )
}

function ProfileNotice() {
  const openTab = useOpenPrimaryTab()
  return (
    <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
      <span>Bentuk usaha atau skema PPh belum diisi, jadi PPh final UMKM, PPh Badan, dan SPT Tahunan belum tampil di kalender ini.</span>
      <Button type="button" variant="outline" className="h-8 text-[12px]" onClick={() => openTab({ id: 'tax-tax-profile', menuKey: 'tax-profile', label: 'Profil Pajak', module: 'tax', path: '/tax/profile' })}>Isi Profil Pajak</Button>
    </div>
  )
}

function TaskTable({ items, caption }: { items: TaxCalendarItem[]; caption: string }) {
  const [selected, setSelected] = useState<TaxCalendarItem | null>(null)
  const close = () => setSelected(null)
  // PPh yang belum disetor pada masa yang sama, untuk diingatkan sebelum menandai SPT-nya sudah lapor.
  const unpaid = (item: TaxCalendarItem) => (item.type === 'ppn'
    ? Math.max(0, item.amount ?? 0)
    : item.type === 'spt_21'
      ? items.find((row) => row.period === item.period && row.type === 'pph_21')?.remaining ?? 0
      : item.type === 'spt_unifikasi'
        ? items.filter((row) => row.period === item.period && (row.type === 'pph_23' || row.type === 'pph_4_2')).reduce((total, row) => total + (row.remaining ?? 0), 0)
        : 0)

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-[13px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
              <th className="py-2 pr-3 font-semibold">Masa Pajak</th>
              <th className="py-2 pr-4 font-semibold">Kewajiban</th>
              <th className="py-2 pr-4 text-right font-semibold">Jumlah</th>
              <th className="py-2 pr-4 font-semibold">Tenggat</th>
              <th className="py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => <TaskRow key={`${item.type}-${item.period}`} item={item} onSelect={() => setSelected(item)} />)}
          </tbody>
        </table>
      </div>
      {selected && (isFiling(selected)
        ? <TaxFilingDialog item={selected} unpaid={unpaid(selected)} onClose={close} />
        : <DepositDialog item={selected} onClose={close} />)}
    </>
  )
}

function TaskRow({ item, onSelect }: { item: TaxCalendarItem; onSelect: () => void }) {
  const status = taskStatus(item)
  const change = differenceText(item)
  const hint = taskHint(item)
  return (
    <tr className="border-b border-[#f1f5f9] align-top text-[#24323a]">
      <td className="whitespace-nowrap py-2 pr-3">{taskPeriod(item)}</td>
      <td className="max-w-[340px] py-2 pr-4">
        {taskLabel(item.type)}
        {hint && <span className="block text-[12px] tabular-nums text-[#64748b]">{hint}</span>}
        {change && <span className="block text-[12px] tabular-nums text-amber-700">{change}</span>}
      </td>
      <td className="py-2 pr-4 text-right tabular-nums">{taskAmount(item)}</td>
      <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{formatDate(item.due_date)}</td>
      <td className="py-2">
        {/* Di layar tablet tombolnya turun ke bawah status supaya tidak terpotong. */}
        <div className="flex flex-col items-start gap-2 lg:flex-row lg:justify-between">
          <span className="inline-flex flex-wrap gap-1">
            <span className={cn('whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium', status.className)}>{status.label}</span>
            {item.is_late && <span className="whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">Lewat tenggat</span>}
          </span>
          <TaskAction item={item} onSelect={onSelect} />
        </div>
      </td>
    </tr>
  )
}

const PAY_PERMISSIONS: Record<TaxDepositType, string> = {
  pph_final_umkm: 'tax.umkm.approve', pph_21: 'tax.payroll.approve', pph_23: 'tax.withholding.approve', pph_4_2: 'tax.withholding.approve', pph_25: 'tax.corporate.approve', pph_29: 'tax.corporate.approve',
}

function TaskAction({ item, onSelect }: { item: TaxCalendarItem; onSelect: () => void }) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const openTab = useOpenPrimaryTab()
  const button = (label: string, onClick: () => void) => (
    <Button type="button" variant="outline" size="sm" className="h-8 whitespace-nowrap text-[12px]" aria-label={`${label} ${taskLabel(item.type)} ${taskPeriod(item)}`} onClick={onClick}>{label}</Button>
  )

  if (item.type === 'pph_final_umkm' && (item.status === 'calculate' || item.difference !== 0)) {
    return can('tax.umkm.view') ? button('Buka', () => openRecordTab({ label: `PPh ${formatPeriod(item.period)}`, path: `/tax/umkm/${item.period}` })) : null
  }
  if (item.type === 'pph_29' && (item.status === 'calculate' || item.difference !== 0)) {
    return can('tax.corporate.view') ? button('Buka', () => openTab({ id: 'tax-tax-corporate', menuKey: 'tax-corporate', label: 'PPh Badan', module: 'tax', path: '/tax/corporate' })) : null
  }
  if (item.type === 'pph_21' && (item.status === 'calculate' || item.difference !== 0)) {
    return can('tax.payroll.view') ? button('Buka', () => openRecordTab({ label: `Gaji ${formatPeriod(item.period)}`, path: `/tax/payroll/${item.period}` })) : null
  }
  if (item.status === 'pay') {
    return can(PAY_PERMISSIONS[item.type as TaxDepositType]) ? button('Catat Setoran', onSelect) : null
  }
  if (!can('tax.calendar.edit')) return null
  if (item.status === 'report') return button('Tandai Sudah Lapor', onSelect)
  return item.filing ? button('Ubah', onSelect) : null
}

/** Setoran dicatat di tempat yang sama dengan halaman asalnya, jadi angkanya tidak bisa berbeda. */
function DepositDialog({ item, onClose }: { item: TaxCalendarItem; onClose: () => void }) {
  const payUmkm = usePayUmkmMonth(item.period)
  const payPayroll = usePayPayroll(item.period)
  const payWithheld = usePayWithholding(item.period, item.type === 'pph_4_2' ? 'pph_4_2' : 'pph_23')
  const payInstallment = usePayInstallment(item.period)
  const payCorporate = usePayCorporateYear(Number(item.period.slice(0, 4)))
  const pay = { pph_final_umkm: payUmkm, pph_21: payPayroll, pph_23: payWithheld, pph_4_2: payWithheld, pph_25: payInstallment, pph_29: payCorporate }[item.type as TaxDepositType]
  return (
    <TaxPaymentDialog
      title={`Catat Setoran ${DEPOSIT_LABELS[item.type as TaxDepositType]} ${taskPeriod(item)}`}
      period={item.period}
      remaining={item.remaining ?? 0}
      onPay={pay.mutateAsync}
      onClose={onClose}
    />
  )
}

function Notes({ calendar }: { calendar: TaxCalendar }) {
  const years = calendar.holiday_years
  return (
    <ul className="list-disc space-y-1 pl-4 text-[12px] text-[#64748b]">
      <li>Jumlahnya perkiraan dari catatan di Finlite. Finlite tidak terhubung ke Coretax, jadi tanda sudah lapor diisi sendiri.</li>
      <li>
        Tenggat yang jatuh di hari Sabtu, Minggu, libur nasional, atau cuti bersama sudah mundur ke hari kerja berikutnya.
        {years.length > 0 && ` Hari libur yang tercatat: tahun ${years.join(' dan ')}.`}
      </li>
      <li>Masa pajak sebelum {formatPeriod(calendar.tracked_from)} tidak diingatkan, karena Finlite tidak tahu apakah sudah dilaporkan sebelum Profil Pajak dibuat.</li>
      <li>
        Belum dihitung di sini: PPh 22 dan PPh 26.{calendar.payroll_hidden && ' PPh 21 karyawan tidak ditampilkan karena Anda tidak punya izin melihat gaji.'}
        {calendar.income_tax_scheme === 'general' && ' Angsuran PPh 25 tampil setelah besarnya diketahui di halaman PPh Badan.'}
      </li>
    </ul>
  )
}

function Payments({ calendar }: { calendar: TaxCalendar }) {
  const types = [...new Set(calendar.payments.map((payment) => payment.tax_type))]
  return (
    <FormSection title={`Setoran untuk Masa Pajak ${calendar.year}`} columns={1}>
      {types.map((type) => (
        <div key={type}>
          <h3 className="text-[12px] font-semibold text-[#475569]">{DEPOSIT_LABELS[type]}</h3>
          <TaxPaymentList payments={calendar.payments.filter((payment) => payment.tax_type === type).map((payment) => ({ ...payment, label: taskPeriod({ type, period: payment.period }) }))} />
        </div>
      ))}
      <p className="text-[12px] text-[#64748b]">Untuk membatalkan setoran, buka halaman pajaknya: PPh Final UMKM, PPh Badan, PPh 21, atau Bukti Potong PPh.</p>
    </FormSection>
  )
}
