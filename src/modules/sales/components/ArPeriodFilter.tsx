import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getDateRangePreset } from '@/components/shared/filter/dateRangeUtils'

interface ArPeriodFilterProps {
  from: string
  to: string
  onChange: (range: { from: string; to: string }) => void
}

/** Filter tanggal laporan riwayat piutang: Dari/Sampai plus pintasan periode. */
export function ArPeriodFilter({ from, to, onChange }: ArPeriodFilterProps) {
  const presets = [
    { label: 'Bulan ini', range: getDateRangePreset('month') },
    { label: 'Tahun ini', range: getDateRangePreset('year') },
    { label: 'Semua', range: { from: '', to: '' } },
  ]

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div>
        <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Dari</Label>
        <Input type="date" aria-label="Dari tanggal" value={from} onChange={(e) => onChange({ from: e.target.value, to })} className="h-9 w-36 text-[13px]" />
      </div>
      <div>
        <Label className="mb-1 block text-[11px] font-semibold uppercase text-[#64748b]">Sampai</Label>
        <Input type="date" aria-label="Sampai tanggal" value={to} onChange={(e) => onChange({ from, to: e.target.value })} className="h-9 w-36 text-[13px]" />
      </div>
      <div className="flex gap-1">
        {presets.map((preset) => {
          const active = preset.range.from === from && preset.range.to === to
          return (
            <Button
              key={preset.label}
              type="button"
              size="sm"
              variant={active ? 'default' : 'outline'}
              className="h-9 px-2.5 text-[12px]"
              onClick={() => onChange(preset.range)}
            >
              {preset.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
