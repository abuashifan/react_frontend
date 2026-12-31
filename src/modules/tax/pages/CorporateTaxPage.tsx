import { useState } from 'react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { cn } from '@/lib/utils'
import { CorporateSummaryTab } from '../components/CorporateSummaryTab'
import { FiscalAccountTable, FiscalAssetTable } from '../components/FiscalTables'
import { InstallmentTab } from '../components/InstallmentTab'
import { TaxProblemState } from '../components/TaxProblemState'
import { useCorporateYear } from '../hooks/useCorporateTax'
import type { CorporateProblem } from '../types/corporateTax.types'

const thisYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, index) => thisYear - index)
const TABS = [
  { key: 'summary', label: 'Hitungan Setahun' }, { key: 'accounts', label: 'Koreksi per Akun' },
  { key: 'assets', label: 'Penyusutan Pajak' }, { key: 'installments', label: 'Angsuran PPh 25' },
] as const
type TabKey = (typeof TABS)[number]['key']

const PROBLEMS: Record<Exclude<CorporateProblem, null>, { title: string; description: string }> = {
  profile_incomplete: { title: 'Isi profil pajak dulu', description: 'Bentuk usaha dan skema PPh menentukan cara menghitung pajaknya.' },
  final_scheme: { title: 'Perusahaan ini memakai PPh final UMKM', description: 'Pajaknya 0,5% dari omzet dan dihitung di halaman PPh Final UMKM. Halaman ini untuk badan usaha yang memakai tarif umum, yang dihitung dari laba.' },
  individual: { title: 'Halaman ini untuk badan usaha', description: 'Bentuk usaha di Profil Pajak adalah orang pribadi. Pajak orang pribadi dengan tarif umum belum bisa dihitung di Finlite.' },
}

/** PPh Badan setahun: hitungan, koreksi fiskal per akun, penyusutan menurut pajak, dan angsuran PPh 25. */
export default function CorporateTaxPage() {
  const [year, setYear] = useState(thisYear)
  const [tab, setTab] = useState<TabKey>('summary')
  const { data, isLoading, isError } = useCorporateYear(year)
  const result = data?.data

  return (
    <WorkspaceLayout
      title="PPh Badan"
      breadcrumb={[{ label: 'Pajak' }, { label: 'PPh Badan' }]}
      action={(
        <select aria-label="Tahun pajak" value={year} onChange={(event) => setYear(Number(event.target.value))} className="h-9 rounded-md border border-input bg-background px-3 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring">
          {YEARS.map((value) => <option key={value} value={value}>Tahun {value}</option>)}
        </select>
      )}
    >
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat PPh Badan. Muat ulang halaman.</div>}
      {result && (result.problem ? <TaxProblemState {...PROBLEMS[result.problem]} /> : (
        <div className="space-y-4">
          <div role="tablist" aria-label="Bagian PPh Badan" className="flex flex-wrap gap-2">
            {TABS.map(({ key, label }) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', tab === key ? 'bg-[#5c9ead] text-white' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]')}>{label}</button>
            ))}
          </div>
          {tab === 'summary' && <CorporateSummaryTab data={result} />}
          {tab === 'accounts' && <FiscalAccountTable data={result} />}
          {tab === 'assets' && <FiscalAssetTable data={result} />}
          {tab === 'installments' && <InstallmentTab data={result} />}
        </div>
      ))}
    </WorkspaceLayout>
  )
}
