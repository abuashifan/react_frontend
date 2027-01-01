import { useState } from 'react'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useToast } from '@/hooks/useToast'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { PayrollEmployeeTable } from '../components/PayrollEmployeeTable'
import { PayrollStatusBadge } from '../components/PayrollStatusBadge'
import { usePayrollYear } from '../hooks/usePayrollTax'
import { formatPeriod } from '../lib/taxFormat'
import { payrollTaxApi } from '../services/payrollTaxApi'
import type { PayrollYear } from '../types/payrollTax.types'

const thisYear = new Date().getFullYear()
/** Cara hitung PPh 21 yang sekarang berlaku sejak 2024. */
const YEARS = Array.from({ length: 5 }, (_, index) => thisYear - index).filter((year) => year >= 2024)
const TABS = [{ key: 'months', label: 'Gaji per Bulan' }, { key: 'employees', label: 'Karyawan' }] as const
type TabKey = (typeof TABS)[number]['key']

/** PPh 21 karyawan: gaji dan pajak tiap bulan, serta daftar orang yang digaji. */
export default function PayrollTaxPage() {
  const [year, setYear] = useState(thisYear)
  const [picked, setPicked] = useState<TabKey | null>(null)
  const { data, isLoading, isError } = usePayrollYear(year)
  const result = data?.data
  // Tanpa karyawan tidak ada gaji yang bisa diisi, jadi dimulai dari daftar karyawan.
  const tab = picked ?? (result?.employees.length === 0 ? 'employees' : 'months')

  return (
    <WorkspaceLayout
      title="PPh 21 Karyawan"
      breadcrumb={[{ label: 'Pajak' }, { label: 'PPh 21 Karyawan' }]}
      action={(
        <select aria-label="Tahun pajak" value={year} onChange={(event) => setYear(Number(event.target.value))} className="h-9 rounded-md border border-input bg-background px-3 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring">
          {YEARS.map((value) => <option key={value} value={value}>Tahun {value}</option>)}
        </select>
      )}
    >
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat PPh 21. Muat ulang halaman.</div>}
      {result && (
        <div className="space-y-4">
          <p className="text-[12px] text-[#64748b]">Isi gaji tiap orang sebulan sekali, lalu Finlite menghitung pajaknya dan mencatat jurnalnya. Angkanya perkiraan. Cocokkan dengan Coretax atau konsultan pajak sebelum melapor.</p>
          <div role="tablist" aria-label="Bagian PPh 21" className="flex flex-wrap gap-2">
            {TABS.map(({ key, label }) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setPicked(key)} className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', tab === key ? 'bg-[#5c9ead] text-white' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]')}>{label}</button>
            ))}
          </div>
          {tab === 'months' ? <MonthTable data={result} /> : <PayrollEmployeeTable data={result} />}
        </div>
      )}
    </WorkspaceLayout>
  )
}

function MonthTable({ data }: { data: PayrollYear }) {
  const { openRecordTab } = useRecordTab()
  const { toast } = useToast()
  const [isDownloading, setIsDownloading] = useState(false)
  const total = (key: 'gross' | 'tax' | 'paid') => data.months.reduce((sum, month) => sum + month[key], 0)

  const download = async () => {
    setIsDownloading(true)
    try {
      await payrollTaxApi.downloadYear(data.year)
    } catch {
      toast.error('Gagal mengunduh Excel. Coba lagi.')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <FormSection title={`Gaji dan PPh 21 ${data.year}`} columns={1}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead>
            <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
              <th className="py-2 pr-3 font-semibold">Bulan</th>
              <th className="py-2 pr-4 text-right font-semibold">Orang</th>
              <th className="py-2 pr-4 text-right font-semibold">Bruto</th>
              <th className="py-2 pr-4 text-right font-semibold">PPh 21</th>
              <th className="py-2 pr-4 text-right font-semibold">Harus Disetor</th>
              <th className="py-2 pr-4 font-semibold">Batas Setor</th>
              <th className="py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.months.map((month) => (
              <tr key={month.period} className={cn('border-b border-[#f1f5f9] text-[#24323a]', month.status === 'empty' && 'text-[#94a3b8]')}>
                <td className="py-2 pr-3">
                  <button type="button" className="whitespace-nowrap text-[#5c9ead] hover:underline" onClick={() => openRecordTab({ label: `Gaji ${formatPeriod(month.period)}`, path: `/tax/payroll/${month.period}` })}>{formatPeriod(month.period)}</button>
                </td>
                <td className="py-2 pr-4 text-right tabular-nums">{month.people}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.gross)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.tax)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.due)}</td>
                <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{month.due > 0 ? formatDate(month.due_date) : '-'}</td>
                <td className="py-2"><PayrollStatusBadge month={month} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-[#24323a]">
              <td className="py-2 pr-3" colSpan={2}>Setahun</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(total('gross'))}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(total('tax'))}</td>
              <td className="py-2 pr-4 text-right text-[12px] font-normal tabular-nums text-[#64748b]" colSpan={3}>Sudah disetor {formatCurrency(total('paid'))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] text-[#64748b]">Excel setahun berisi rincian tiap orang per bulan dan angka untuk bukti potong BPA1. Bukti potongnya tetap dibuat di Coretax.</p>
        <Button type="button" variant="outline" className="h-9 shrink-0 text-[13px]" disabled={isDownloading || total('gross') === 0} onClick={() => void download()}>{isDownloading ? 'Mengunduh...' : 'Unduh Excel'}</Button>
      </div>
    </FormSection>
  )
}
