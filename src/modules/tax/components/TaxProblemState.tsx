import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { Button } from '@/components/ui/button'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'

/** Layar saat Profil Pajak belum cocok dengan halaman yang dibuka. */
export function TaxProblemState({ title, description }: { title: string; description: string }) {
  const openTab = useOpenPrimaryTab()
  return (
    <div className="rounded-lg border border-[#d9e2e5] bg-white">
      <EmptyState
        title={title}
        description={description}
        action={<Button type="button" className="h-9 text-[13px]" onClick={() => openTab({ id: 'tax-tax-profile', menuKey: 'tax-profile', label: 'Profil Pajak', module: 'tax', path: '/tax/profile' })}>Buka Profil Pajak</Button>}
      />
    </div>
  )
}
