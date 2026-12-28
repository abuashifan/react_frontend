import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Check, ChevronsUpDown, Loader2, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useEditLock } from '@/hooks/useEditLock'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/lib/utils'
import { recallSelectLabel, rememberSelectLabel } from '@/lib/selectLabelCache'
import { useAuthStore } from '@/stores/useAuthStore'
import type { SelectOption } from '@/types/common.types'

interface SearchableSelectBaseProps {
  onSearch: (query: string) => Promise<SelectOption<number>[]>
  placeholder?: string
  disabled?: boolean
  error?: string
  label?: string
  triggerId?: string
  triggerAriaLabel?: string
  size?: 'sm' | 'md'
  selectedOptions?: SelectOption<number>[]
  /**
   * Varian untuk sel `LineItemsTable` bermode `bordered`: trigger tampil tanpa
   * border/rounded/background sendiri supaya menyatu dengan grid tabel.
   * Tanpa ini, sel tabel dan border trigger saling bertumpuk.
   */
  flush?: boolean
  /**
   * Jenis data (mis. `contact`, `warehouse`, `coa`). Bila diisi, label pilihan diingat
   * per perusahaan supaya tetap tampil setelah form dipasang ulang (pindah tab,
   * draft dipulihkan), bukan berubah menjadi "#ID". Pakai kunci yang sama hanya
   * untuk data dari tabel yang sama.
   */
  cacheKey?: string
}

interface SearchableSelectSingleProps extends SearchableSelectBaseProps {
  multiple?: false
  value: number | null
  /** `option` tersedia saat user memilih dari hasil pencarian (berguna untuk preload label). */
  onChange: (value: number | null, option?: SelectOption<number>) => void
}

interface SearchableSelectMultipleProps extends SearchableSelectBaseProps {
  multiple: true
  value: number[]
  onChange: (value: number[]) => void
}

type SearchableSelectProps = SearchableSelectSingleProps | SearchableSelectMultipleProps

const DEBOUNCE_MS = 300

/**
 * Area layar yang benar-benar terlihat (di atas papan ketik HP). Modal pemilih di HP memakai
 * ini sebagai tinggi supaya tombol OK/Batal di bawahnya tidak tertutup papan ketik.
 */
function useVisibleViewport(active: boolean) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) return
    const update = () => setBox({ top: viewport.offsetTop, height: viewport.height })
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      setBox(null)
    }
  }, [active])
  return box
}
const MAX_RESULTS = 10

export function SearchableSelect({
  multiple,
  value,
  onChange,
  onSearch,
  placeholder = 'Ketik untuk mencari...',
  disabled: isDisabled,
  error,
  label,
  triggerId,
  triggerAriaLabel,
  size = 'md',
  selectedOptions = [],
  flush = false,
  cacheKey,
}: SearchableSelectProps) {
  // Tombol hapus pilihan bukan elemen form, jadi tidak ikut mati oleh `fieldset` di FormLayout.
  const { lockedBy } = useEditLock()
  const disabled = isDisabled || !!lockedBy
  const companyId = useAuthStore((state) => state.activeCompanyId)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [options, setOptions] = useState<SelectOption<number>[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [localSelected, setLocalSelected] = useState<SelectOption<number>[]>(selectedOptions)

  const isMobile = useIsMobile()
  // Pilihan sementara di modal HP; baru dipakai form setelah menekan OK.
  const [draft, setDraft] = useState<number[]>([])
  const [draftOptions, setDraftOptions] = useState<Map<number, SelectOption<number>>>(new Map())
  const visibleViewport = useVisibleViewport(open && isMobile)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const selectedValues = useMemo(
    () => (Array.isArray(value) ? value : value !== null ? [value] : []),
    [value],
  )

  // Label dari data server (selectedOptions) ikut diingat, untuk dipakai saat
  // form dipasang ulang tanpa data itu (mode buat + draft dipulihkan).
  useEffect(() => {
    if (!cacheKey) return
    selectedOptions.forEach((option) => rememberSelectLabel(companyId, cacheKey, option))
  }, [cacheKey, companyId, selectedOptions])

  const knownSelectedOptions = useMemo(() => {
    const byValue = new Map<number, SelectOption<number>>()
    if (cacheKey) {
      selectedValues.forEach((selectedValue) => {
        const remembered = recallSelectLabel(companyId, cacheKey, selectedValue)
        if (remembered) byValue.set(selectedValue, remembered)
      })
    }
    selectedOptions.forEach((option) => byValue.set(option.value, option))
    localSelected.forEach((option) => byValue.set(option.value, option))
    return Array.from(byValue.values())
  }, [cacheKey, companyId, localSelected, selectedOptions, selectedValues])

  const displayLabel = useMemo(() => {
    if (selectedValues.length === 0) return null
    const labels = selectedValues
      .map((selectedValue) => knownSelectedOptions.find((opt) => opt.value === selectedValue)?.label)
      .filter((selectedLabel): selectedLabel is string => Boolean(selectedLabel))

    if (labels.length === 0) {
      // Fallback: pakai sublabel (mis. kode akun) jika tersedia, kalau tidak
      // tampilkan ID numerik — tapi hanya sebagai last resort.
      const withSublabel = selectedValues
        .map((selectedValue) => knownSelectedOptions.find((opt) => opt.value === selectedValue)?.sublabel)
        .filter((s): s is string => Boolean(s))
      if (withSublabel.length > 0) {
        return multiple ? withSublabel.join(', ') : withSublabel[0]
      }
      return multiple ? `${selectedValues.length} item dipilih` : `#${selectedValues[0]}`
    }

    return multiple ? labels.join(', ') : labels[0]
  }, [knownSelectedOptions, multiple, selectedValues])

  const search = useCallback(
    (q: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)

      setIsSearching(true)
      debounceRef.current = setTimeout(async () => {
        try {
          // Query kosong = preload opsi awal (service mengembalikan top aktif).
          const results = await onSearch(q)
          setOptions(results.slice(0, MAX_RESULTS))
          setActiveIndex(-1)
        } catch {
          setOptions([])
        } finally {
          setIsSearching(false)
          setHasSearched(true)
        }
      }, DEBOUNCE_MS)
    },
    [onSearch],
  )

  const handleOpen = (next: boolean) => {
    setOpen(next)
    if (next) {
      setDraft(selectedValues)
      setDraftOptions(new Map(knownSelectedOptions.map((option) => [option.value, option])))
      setQuery('')
      setOptions([])
      setHasSearched(false)
      // Preload opsi awal begitu dropdown dibuka agar langsung usable.
      search('')
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }

  const handleSelect = (opt: SelectOption<number>) => {
    if (cacheKey) rememberSelectLabel(companyId, cacheKey, opt)
    setLocalSelected((current) => {
      const withoutCurrent = current.filter((item) => item.value !== opt.value)
      return [...withoutCurrent, opt]
    })

    if (multiple) {
      const exists = value.includes(opt.value)
      onChange(exists ? value.filter((item) => item !== opt.value) : [...value, opt.value])
    } else {
      onChange(opt.value, opt)
      setOpen(false)
      setQuery('')
      setOptions([])
    }
  }

  const toggleDraft = (opt: SelectOption<number>) => {
    setDraftOptions((current) => new Map(current).set(opt.value, opt))
    setDraft((current) =>
      multiple ? (current.includes(opt.value) ? current.filter((item) => item !== opt.value) : [...current, opt.value]) : [opt.value],
    )
  }

  const commitDraft = () => {
    const chosen = draft
      .map((id) => draftOptions.get(id))
      .filter((option): option is SelectOption<number> => Boolean(option))
    chosen.forEach((option) => {
      if (cacheKey) rememberSelectLabel(companyId, cacheKey, option)
    })
    setLocalSelected(chosen)
    if (multiple) {
      onChange(draft)
    } else if (chosen[0]) {
      onChange(chosen[0].value, chosen[0])
    }
    setOpen(false)
    setQuery('')
    setOptions([])
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    setLocalSelected([])
    if (multiple) {
      onChange([])
    } else {
      onChange(null)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault()
      handleSelect(options[activeIndex])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showEmpty = !isSearching && hasSearched && options.length === 0
  const modalTitle = (label ?? placeholder).replace(/\s*\*$/, '').replace(/(\.{2,}|…)$/, '') || 'Pilih'
  const draftSummary = draft.map((id) => draftOptions.get(id)?.label ?? `#${id}`).join(', ')
  const hasValue = selectedValues.length > 0

  const triggerButton = (
          <button
            id={triggerId}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-label={triggerAriaLabel ?? label ?? placeholder}
            className={cn(
              'flex w-full items-center justify-between text-left transition-colors focus-visible:outline-none',
              flush
                ? 'h-8 rounded-none border-0 bg-transparent px-2 text-[12px] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5c9ead]/40'
                : [
                    'rounded-md border bg-white px-2.5 focus-visible:ring-2 focus-visible:ring-[#5c9ead]/30',
                    size === 'sm' ? 'h-[30px] text-[12px]' : 'h-[34px] lg:h-9 text-[13px] lg:text-sm',
                    error ? 'border-red-400 focus-visible:ring-red-500/20' : 'border-[#d9e2e5] hover:border-[#5c9ead]',
                  ],
              flush && !disabled && 'hover:bg-[#f8fbfc]',
              flush && error && 'ring-1 ring-inset ring-red-400',
              disabled && (flush ? 'cursor-not-allowed text-[#94a3b8]' : 'cursor-not-allowed bg-[#f8fbfc] text-[#94a3b8] opacity-60'),
            )}
            onKeyDown={handleKeyDown}
            onClick={isMobile ? () => handleOpen(true) : undefined}
          >
            <span className={cn('truncate', !displayLabel && 'text-[#94a3b8]')}>
              {displayLabel ?? placeholder}
            </span>
            <div className="flex items-center gap-1 ml-2 shrink-0">
              {hasValue && !disabled && (
                <span onClick={handleClear}>
                  <X className="w-3.5 h-3.5 text-[#94a3b8] hover:text-[#24323a] transition-colors" />
                </span>
              )}
              <ChevronsUpDown className="w-3.5 h-3.5 text-[#94a3b8]" />
            </div>
          </button>
  )

  return (
    <div className="flex flex-col gap-1">
      {label && <span className="text-[12px] font-medium text-[#24323a]">{label}</span>}

      {isMobile ? triggerButton : (
      <Popover open={open} onOpenChange={handleOpen}>
        <PopoverTrigger asChild>
          {triggerButton}
        </PopoverTrigger>

        <PopoverContent
          className="z-[70] w-[var(--radix-popover-trigger-width)] min-w-[200px] overflow-hidden rounded-lg border-[#d9e2e5] p-0 shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
          align="start"
          sideOffset={4}
          collisionPadding={12}
        >
          {/* Search input */}
          <div className="sticky top-0 z-10 border-b border-[#f1f5f9] bg-white px-2 pb-1 pt-2">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                search(e.target.value)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ketik untuk mencari..."
              className="h-7 w-full rounded border border-[#d9e2e5] px-2 text-[12px] outline-none focus:border-[#5c9ead] focus:shadow-[0_0_0_3px_rgba(92,158,173,0.12)]"
            />
          </div>

          {/* Results */}
          <div role="listbox" className="max-h-[min(280px,calc(100dvh-96px))] overflow-y-auto py-1">
            {isSearching && (
              <div className="flex h-10 items-center justify-center gap-2 px-3 text-[13px] text-[#64748b]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Mencari...
              </div>
            )}

            {showEmpty && (
              <p className="flex h-10 items-center justify-center px-3 text-[13px] text-[#94a3b8]">
                Tidak ditemukan
              </p>
            )}

            {options.map((opt, idx) => (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={opt.value === value}
                onClick={() => handleSelect(opt)}
                className={cn(
                  'flex h-9 w-full items-center justify-between gap-2 px-3 text-left text-[13px]',
                  'transition-colors hover:bg-[#EFF9FB] hover:text-[#326273]',
                  activeIndex === idx && 'bg-[#EFF9FB] text-[#326273]',
                )}
              >
                <span className="min-w-0 truncate">{opt.label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {opt.sublabel && (
                    <span className="text-[11px] tabular-nums text-[#94a3b8]">{opt.sublabel}</span>
                  )}
                  <Check
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      selectedValues.includes(opt.value) ? 'text-[#5c9ead]' : 'invisible',
                    )}
                  />
                </span>
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      )}

      {isMobile && (
        <Dialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
          <DialogContent
            aria-describedby={undefined}
            style={visibleViewport ? { top: visibleViewport.top, height: visibleViewport.height, maxHeight: visibleViewport.height } : undefined}
            className="flex flex-col gap-0 overflow-hidden p-0"
          >
            <DialogHeader className="flex-shrink-0 border-b border-[#d9e2e5] bg-[#326273] px-4 py-3">
              <DialogTitle className="pr-8 text-[15px] font-semibold text-white">{modalTitle}</DialogTitle>
            </DialogHeader>

            <div className="flex-shrink-0 border-b border-[#f1f5f9] px-4 py-3">
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  search(e.target.value)
                }}
                placeholder="Ketik untuk mencari..."
                aria-label={`Cari ${modalTitle.toLowerCase()}`}
                className="h-11 w-full rounded-md border border-[#d9e2e5] px-3 outline-none focus:border-[#5c9ead] focus:shadow-[0_0_0_3px_rgba(92,158,173,0.12)]"
              />
              {draft.length > 0 && (
                <p className="mt-2 truncate text-[12px] text-[#64748b]">
                  Dipilih: <span className="font-semibold text-[#24323a]">{draftSummary}</span>
                </p>
              )}
            </div>

            <div role="listbox" aria-multiselectable={multiple || undefined} className="min-h-0 flex-1 overflow-y-auto">
              {isSearching && (
                <div className="flex h-14 items-center justify-center gap-2 px-4 text-[14px] text-[#64748b]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mencari...
                </div>
              )}
              {showEmpty && (
                <p className="flex h-14 items-center justify-center px-4 text-[14px] text-[#94a3b8]">Tidak ditemukan</p>
              )}
              {options.map((opt) => {
                const picked = draft.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={picked}
                    onClick={() => toggleDraft(opt)}
                    className={cn(
                      'flex min-h-[52px] w-full items-center gap-3 border-b border-[#f1f5f9] px-4 py-2 text-left',
                      picked ? 'bg-[#EFF9FB]' : 'active:bg-[#f8fafc]',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-[#24323a]">{opt.label}</span>
                      {opt.sublabel && <span className="block truncate text-[12px] text-[#64748b]">{opt.sublabel}</span>}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-5 w-5 flex-shrink-0 items-center justify-center border',
                        multiple ? 'rounded' : 'rounded-full',
                        picked ? 'border-[#5c9ead] bg-[#5c9ead] text-white' : 'border-[#cbd5e1]',
                      )}
                    >
                      {picked && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-shrink-0 gap-2 border-t border-[#d9e2e5] bg-white p-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11 flex-1 text-[15px]">
                Batal
              </Button>
              <Button
                type="button"
                onClick={commitDraft}
                disabled={!multiple && draft.length === 0}
                className="h-11 flex-1 bg-[#5c9ead] text-[15px] hover:bg-[#4a8593]"
              >
                OK
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {error && <p className="text-[11px] text-red-500">{error}</p>}
    </div>
  )
}
