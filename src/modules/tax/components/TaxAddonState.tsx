import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'
import type { TaxAddon } from '../types/tax.types'

function ContactButton({ addon, label }: { addon: TaxAddon; label: string }) {
  if (!addon.contact_url) return <span className="text-[13px] text-[#64748b]">Hubungi penyedia aplikasi.</span>
  return (
    <Button asChild className="h-9 bg-[#5c9ead] px-5 text-[13px] hover:bg-[#4a8a9b]">
      <a href={addon.contact_url} target="_blank" rel="noreferrer">{label}</a>
    </Button>
  )
}

/** Sampai kapan add-on aktif, atau ajakan memperpanjang. */
export function TaxAddonStatus({ addon }: { addon: TaxAddon }) {
  if (addon.active) {
    const text = addon.state === 'grace'
      ? `Masa langganan berakhir ${formatDate(addon.ends_at)}. Perpanjang supaya tetap bisa mengisi.`
      : `${addon.is_trial ? 'Masa coba' : 'Aktif'} sampai ${formatDate(addon.ends_at)}.`
    return (
      <div className={cn('rounded-md border px-4 py-3 text-[12px]', addon.state === 'grace' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-[#d9e2e5] bg-white text-[#64748b]')}>
        <span className="font-semibold">Add-on Pajak.</span> {text}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
      <span>Langganan add-on Pajak sudah berakhir. Data tetap bisa dibaca, tetapi tidak bisa diubah.</span>
      <ContactButton addon={addon} label="Perpanjang" />
    </div>
  )
}

/** Layar sebelum add-on Pajak dibeli. */
export function TaxAddonInactive({ addon }: { addon: TaxAddon }) {
  return (
    <div className="rounded-lg border border-[#d9e2e5] bg-white">
      <EmptyState
        title="Add-on Pajak belum aktif"
        description="Add-on ini untuk pajak penghasilan usaha. PPN sudah termasuk di aplikasi dan tidak memerlukannya."
        action={<ContactButton addon={addon} label="Aktifkan Add-on" />}
      />
    </div>
  )
}
