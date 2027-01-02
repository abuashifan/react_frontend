import { useEffect, useRef, useState } from 'react'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FilterSection } from '@/components/shared/layout/FilterSidebar'
import type { AmountRange } from './amountRangeUtils'

interface AmountRangeFilterSectionProps {
  value: AmountRange
  onChange: (range: AmountRange) => void
  debounceMs?: number
}

/** Saringan nominal terendah dan tertinggi. Daftar baru dimuat setelah pengguna berhenti mengetik. */
export function AmountRangeFilterSection({ value, onChange, debounceMs = 500 }: AmountRangeFilterSectionProps) {
  const [draft, setDraft] = useState(value)
  const [prevValue, setPrevValue] = useState(value)
  const timer = useRef<number | undefined>(undefined)

  // Ikut kosong saat "Reset Filter" ditekan di halaman pemanggil.
  if (value !== prevValue) {
    setPrevValue(value)
    setDraft(value)
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const update = (next: AmountRange) => {
    setDraft(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => onChange(next), debounceMs)
  }

  return (
    <FilterSection title="Nominal">
      <div className="flex flex-col gap-2">
        {([['min', 'Terendah'], ['max', 'Tertinggi']] as const).map(([key, label]) => (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#64748b]">{label}</span>
            <AmountInput
              value={draft[key]}
              onChange={(amount) => update({ ...draft, [key]: amount })}
              decimals={2}
              placeholder="Rp"
              ariaLabel={`Nominal ${label.toLowerCase()}`}
              className="h-8 text-[12px]"
            />
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-4 text-[#94a3b8]">Isi angka yang sama di keduanya untuk mencari nominal yang persis.</p>
    </FilterSection>
  )
}
