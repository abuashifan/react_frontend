import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { FONT_SIZE_OPTIONS } from '@/lib/appearance'
import { cn } from '@/lib/utils'
import { useAppearanceStore } from '@/stores/useAppearanceStore'

interface AppearanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Pengaturan tampilan: ukuran huruf dan mode malam. Berlaku langsung dan disimpan di perangkat ini. */
export function AppearanceDialog({ open, onOpenChange }: AppearanceDialogProps) {
  const fontSize = useAppearanceStore((s) => s.fontSize)
  const night = useAppearanceStore((s) => s.night)
  const setFontSize = useAppearanceStore((s) => s.setFontSize)
  const setNight = useAppearanceStore((s) => s.setNight)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Tampilan</DialogTitle>
          <DialogDescription>Berlaku langsung dan disimpan di perangkat ini saja.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-[13px] font-medium text-[#24323a]">Ukuran huruf</legend>
            <div className="grid gap-1.5" role="radiogroup" aria-label="Ukuran huruf">
              {FONT_SIZE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={fontSize === o.value}
                  onClick={() => setFontSize(o.value)}
                  className={cn(
                    'flex items-center justify-between rounded-md border px-3 py-2 text-left text-[13px]',
                    fontSize === o.value ? 'border-[#326273] bg-[#EFF9FB] font-medium text-[#24323a]' : 'border-[#d9e2e5] bg-white text-[#334155] hover:bg-[#f8fbfc]',
                  )}
                >
                  <span>{o.label}</span>
                  <span className="text-[12px] text-[#64748b]">{o.hint}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 rounded-md bg-[#f8fafc] px-3 py-2 text-[13px] text-[#334155]">
              Contoh: Faktur penjualan Rp 1.250.000
            </p>
          </fieldset>

          <div className="flex items-center justify-between gap-3">
            <div>
              <label htmlFor="appearance-night" className="text-[13px] font-medium text-[#24323a]">Mode malam</label>
              <p className="text-[12px] text-[#64748b]">Layar gelap, lebih nyaman di ruangan redup.</p>
            </div>
            <Switch id="appearance-night" checked={night} onCheckedChange={setNight} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
