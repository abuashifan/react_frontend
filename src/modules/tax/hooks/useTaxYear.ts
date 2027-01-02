import { create } from 'zustand'

interface TaxYearState {
  /** null = pengguna belum memilih. */
  chosen: number | null
  setYear: (year: number) => void
}

const useTaxYearStore = create<TaxYearState>((set) => ({ chosen: null, setYear: (chosen) => set({ chosen }) }))

/** Tahun pajak yang sedang dilihat, sama di semua halaman Pajak supaya tidak perlu dipilih ulang tiap pindah halaman. */
export function useTaxYear() {
  const { chosen, setYear } = useTaxYearStore()
  return { chosen, year: chosen ?? new Date().getFullYear(), setYear }
}
