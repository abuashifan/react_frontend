import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { Button } from '@/components/ui/button'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import type { UmkmProblem } from '../types/umkmTax.types'

/** Layar sebelum profil pajak siap: PPh final belum bisa dihitung untuk perusahaan ini. */
export function UmkmProblemState({ problem }: { problem: Exclude<UmkmProblem, null> }) {
  const openTab = useOpenPrimaryTab()
  return (
    <div className="rounded-lg border border-[#d9e2e5] bg-white">
      <EmptyState
        title={problem === 'general_scheme' ? 'Perusahaan ini memakai tarif umum' : 'Isi profil pajak dulu'}
        description={problem === 'general_scheme'
          ? 'Skema PPh di Profil Pajak adalah tarif umum, yang dihitung dari laba. Halaman ini hanya untuk PPh final UMKM 0,5% dari omzet.'
          : 'Bentuk usaha dan skema PPh menentukan cara menghitung pajaknya.'}
        action={<Button type="button" className="h-9 text-[13px]" onClick={() => openTab({ id: 'tax-tax-profile', menuKey: 'tax-profile', label: 'Profil Pajak', module: 'tax', path: '/tax/profile' })}>Buka Profil Pajak</Button>}
      />
    </div>
  )
}
