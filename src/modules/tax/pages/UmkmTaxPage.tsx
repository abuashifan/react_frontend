import { useState } from 'react'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { TaxCheckList } from '../components/TaxSteps'
import { RevenueAccountsDialog, UmkmYearDialog } from '../components/UmkmYearDialog'
import { UmkmProblemState } from '../components/UmkmProblemState'
import { UmkmSettledDialog } from '../components/UmkmSettledDialog'
import { UmkmStatusBadge } from '../components/UmkmStatusBadge'
import { TaxYearSelect } from '../components/TaxYearSelect'
import { settledGapText } from '../components/umkmLabels'
import { useUmkmYear } from '../hooks/useUmkmTax'
import { useTaxYear } from '../hooks/useTaxYear'
import { formatPeriod } from '../lib/taxFormat'
import type { UmkmYear } from '../types/umkmTax.types'

/** PPh final UMKM 0,5% setahun: omzet, pajak, dan setoran tiap bulan. */
export default function UmkmTaxPage() {
  const { year, setYear } = useTaxYear()
  const { data, isLoading, isError } = useUmkmYear(year)
  const result = data?.data

  return (
    <WorkspaceLayout
      title="PPh Final UMKM"
      breadcrumb={[{ label: 'Pajak' }, { label: 'PPh Final UMKM' }]}
      action={<TaxYearSelect year={year} onChange={setYear} />}
    >
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat PPh final UMKM. Muat ulang halaman.</div>}
      {result && (result.problem ? <UmkmProblemState problem={result.problem} /> : <UmkmYearContent data={result} />)}
    </WorkspaceLayout>
  )
}

function UmkmYearContent({ data }: { data: UmkmYear }) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const [dialog, setDialog] = useState<'year' | 'accounts' | 'settled' | null>(null)
  // Yang menunggu diposting, dan yang sudah ditandai dibayar sebelumnya.
  const settleable = data.months.filter((month) => month.status === 'ready' || month.status === 'settled')
  const gaps = data.months.flatMap((month) => { const text = settledGapText(month); return text ? [{ period: month.period, text }] : [] })
  const guesses = data.accounts.filter((account) => account.is_guess).length

  return (
    <div className="space-y-4">
      <p className="text-[12px] text-[#64748b]">
        Angka di halaman ini perkiraan dari catatan di Finlite. Klik satu bulan untuk melihat asal angkanya, mencatat setoran, dan mengisi omzet dari luar Finlite.
      </p>

      <FormSection title={`Omzet dan Pajak ${data.year}`} columns={1}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
                <th className="py-2 pr-3 font-semibold">Bulan</th>
                <th className="py-2 pr-4 text-right font-semibold">Omzet</th>
                <th className="py-2 pr-4 text-right font-semibold">Kena Pajak</th>
                <th className="py-2 pr-4 text-right font-semibold">Harus Disetor</th>
                <th className="py-2 pr-4 text-right font-semibold">Sudah Disetor</th>
                <th className="py-2 pr-4 font-semibold">Batas Setor</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.months.map((month) => (
                <tr key={month.period} className={cn('border-b border-[#f1f5f9] text-[#24323a]', month.status === 'future' && 'text-[#94a3b8]')}>
                  <td className="py-2 pr-3">
                    <button type="button" className="whitespace-nowrap text-[#5c9ead] hover:underline" onClick={() => openRecordTab({ label: `PPh ${formatPeriod(month.period)}`, path: `/tax/umkm/${month.period}` })}>{formatPeriod(month.period)}</button>
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.turnover)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.taxable)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.posted_due ?? month.due)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.paid)}</td>
                  <td className="whitespace-nowrap py-2 pr-4 tabular-nums">{(month.posted_due ?? month.due) > 0 ? formatDate(month.due_date) : '-'}</td>
                  <td className="py-2"><UmkmStatusBadge month={month} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold text-[#24323a]">
                <td className="py-2 pr-3">Setahun</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(data.totals.turnover)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(data.totals.taxable)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(data.months.reduce((total, month) => total + (month.posted_due ?? month.due), 0))}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(data.totals.paid)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-[12px] text-[#64748b]">
          Omzet dihitung dari tanggal faktur, bukan tanggal uang diterima. Batas setor yang jatuh di Sabtu, Minggu, libur nasional, dan cuti bersama yang tercatat di Finlite sudah digeser ke hari kerja berikutnya.
        </p>
        {gaps.map((gap) => (
          <p key={gap.period} className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800"><span className="font-semibold">{formatPeriod(gap.period)}.</span> {gap.text}</p>
        ))}
        {settleable.length > 0 && can('tax.umkm.approve') && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] text-[#64748b]">Ada bulan yang sudah dibayar dan dicatat sebelum memakai menu Pajak? Tandai saja, jangan diposting lagi.</p>
            <Button type="button" variant="outline" className="h-9 shrink-0 text-[13px]" onClick={() => setDialog('settled')}>Sudah Dibayar Sebelumnya</Button>
          </div>
        )}
      </FormSection>

      <FormSection title="Syarat Memakai Skema Ini" columns={1}>
        <TaxCheckList checks={data.checks} />
      </FormSection>

      <FormSection title="Omzet yang Dihitung" columns={1}>
        <dl className="grid gap-3 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-[12px] text-[#64748b]">Omzet tahun {data.year - 1}</dt>
            <dd className="tabular-nums text-[#24323a]">
              {data.previous_year_turnover !== null
                ? `${formatCurrency(data.previous_year_turnover)} (diisi sendiri)`
                : data.recorded_previous_year_turnover > 0 ? `${formatCurrency(data.recorded_previous_year_turnover)} (catatan Finlite)` : 'Belum diketahui'}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#64748b]">Retur penjualan</dt>
            <dd className="text-[#24323a]">{data.deduct_returns ? 'Mengurangi omzet' : 'Tidak mengurangi omzet'}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#64748b]">Akun pendapatan</dt>
            <dd className="text-[#24323a]">{guesses > 0 ? `${guesses} akun masih tebakan, periksa dulu` : 'Sudah diperiksa'}</dd>
          </div>
        </dl>
        {can('tax.umkm.edit') && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog('year')}>Pengaturan Omzet</Button>
            <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog('accounts')}>Pilih Akun</Button>
          </div>
        )}
      </FormSection>

      {dialog === 'year' && <UmkmYearDialog data={data} onClose={() => setDialog(null)} />}
      {dialog === 'settled' && <UmkmSettledDialog year={data.year} months={settleable} onClose={() => setDialog(null)} />}
      {dialog === 'accounts' && <RevenueAccountsDialog data={data} onClose={() => setDialog(null)} />}
    </div>
  )
}
