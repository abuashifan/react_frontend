import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** Alasan yang paling sering dipakai; pengguna tetap bebas menulis sendiri. */
const SUGGESTIONS = ['Barang/jasa tidak kena PPN', 'PPN dibebaskan', 'Ekspor', 'Sebelum menjadi PKP']

export const UNTAXED_REASON_MAX = 255

interface UntaxedReasonInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/** Alasan faktur tidak kena PPN. Boleh dikosongkan; dipakai di faktur dan di laporan selisih PPN. */
export function UntaxedReasonInput({ id, value, onChange, disabled = false }: UntaxedReasonInputProps) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
        Alasan tanpa PPN <span className="font-normal normal-case">(boleh dikosongkan)</span>
      </Label>
      <Input
        id={id}
        value={value}
        maxLength={UNTAXED_REASON_MAX}
        disabled={disabled}
        placeholder="Pilih di bawah atau tulis sendiri"
        onChange={(event) => onChange(event.target.value)}
        className="h-9 text-[13px]"
      />
      {!disabled && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onChange(suggestion)}
              className="rounded-full border border-[#d9e2e5] bg-white px-2.5 py-1 text-[11px] text-[#326273] hover:bg-[#f0f7f9]"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
