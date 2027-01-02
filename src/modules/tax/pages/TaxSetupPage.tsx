import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'
import { findRibbonItemByPath } from '@/router/moduleConfig'
import type { ModuleKey } from '@/stores/useTabStore'
import { TaxAddonInactive, TaxAddonStatus } from '../components/TaxAddonState'
import { TaxYearSelect } from '../components/TaxYearSelect'
import { useTaxProfile, useTaxSetup } from '../hooks/useTaxProfile'
import { useTaxYear } from '../hooks/useTaxYear'
import type { TaxSetupGuide, TaxSetupStatus } from '../types/tax.types'

const STATUS: Record<TaxSetupStatus, { label: string; className: string }> = {
  done: { label: 'Beres', className: 'bg-emerald-50 text-emerald-700' },
  todo: { label: 'Perlu dikerjakan', className: 'bg-amber-50 text-amber-800' },
  check: { label: 'Perlu dicek', className: 'bg-[#e8f1f4] text-[#326273]' },
  info: { label: 'Info', className: 'bg-[#f1f5f9] text-[#475569]' },
}

/** Halaman tempat sebuah langkah dikerjakan. */
const PATHS: Record<string, string> = {
  profile: '/tax/profile',
  accounts: '/settings/account-mapping',
  fiscal_year: '/accounting/fiscal-years',
  umkm: '/tax/umkm',
  corporate: '/tax/corporate',
  payroll: '/tax/payroll',
  withholding: '/tax/withholding',
  calendar: '/tax/calendar',
}

/** Panduan Mulai: yang perlu diisi supaya pajak setahun penuh bisa dihitung, termasuk bila mulai di tengah tahun. */
export default function TaxSetupPage() {
  const { chosen, setYear } = useTaxYear()
  const addon = useTaxProfile().data?.data.addon
  const { data, isLoading, isError } = useTaxSetup(chosen)
  const guide = data?.data
  const inactive = addon && addon.state === 'none' && !addon.active

  return (
    <WorkspaceLayout
      title="Panduan Mulai"
      breadcrumb={[{ label: 'Pajak' }, { label: 'Panduan Mulai' }]}
      action={guide && !inactive ? <TaxYearSelect year={guide.year} onChange={setYear} /> : undefined}
    >
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat panduan. Muat ulang halaman.</div>}
      {guide && addon && (inactive ? <TaxAddonInactive addon={addon} /> : (
        <div className="space-y-4">
          <TaxAddonStatus addon={addon} />
          <SetupSteps guide={guide} />
        </div>
      ))}
    </WorkspaceLayout>
  )
}

function SetupSteps({ guide }: { guide: TaxSetupGuide }) {
  const { can } = usePermission()
  const openTab = useOpenPrimaryTab()
  const { setYear } = useTaxYear()
  const waiting = guide.steps.filter((step) => step.status === 'todo').length

  const open = (path: string) => {
    const target = findRibbonItemByPath(path)
    if (!target) return
    // Halaman yang dibuka memakai tahun yang sama dengan panduan ini.
    setYear(guide.year)
    openTab({ id: `${target.module.id}-${target.item.id}`, menuKey: target.item.id, label: target.item.label, module: target.module.id as ModuleKey, path })
  }

  return (
    <FormSection title={`Yang Perlu Diisi untuk Pajak ${guide.year}`} columns={1}>
      <p className="text-[13px] text-[#64748b]">
        Pajak dihitung dari pembukuan setahun penuh, bukan dari tanggal mulai langganan. Kerjakan dari atas ke bawah. {waiting > 0 ? `Masih ada ${waiting} langkah yang perlu dikerjakan.` : 'Tidak ada langkah yang wajib tersisa.'} Statusnya berubah sendiri setelah datanya diisi.
      </p>
      <ol className="divide-y divide-[#f1f5f9]">
        {guide.steps.map((step, index) => {
          const path = PATHS[step.key] ?? PATHS[step.key.split('_')[0]]
          const item = path ? findRibbonItemByPath(path)?.item : undefined
          const allowed = typeof item?.permission === 'string' && can(item.permission)
          return (
            <li key={step.key} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-right text-[13px] tabular-nums text-[#64748b]">{index + 1}.</span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-[#24323a]">{step.title}</h3>
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', STATUS[step.status].className)}>{STATUS[step.status].label}</span>
                  </div>
                  <p className="max-w-[640px] text-[13px] text-[#475569]">{step.text}</p>
                </div>
              </div>
              {item && allowed && (
                <Button type="button" variant={step.status === 'todo' ? 'default' : 'outline'} className="h-9 shrink-0 self-start text-[13px]" onClick={() => open(path)}>Buka {item.label}</Button>
              )}
            </li>
          )
        })}
      </ol>
      <p className="text-[12px] text-[#64748b]">Panduan ini membaca data di Finlite, jadi tidak tahu yang dicatat di tempat lain. Hasil hitungannya perkiraan. Cocokkan dengan Coretax atau konsultan pajak sebelum melapor.</p>
    </FormSection>
  )
}
