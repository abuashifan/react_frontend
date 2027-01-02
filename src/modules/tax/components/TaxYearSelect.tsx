const LENGTH = 5

/** Pilihan tahun pajak: tahun ini dan empat tahun sebelumnya. */
export function TaxYearSelect({ year, onChange, from = 0 }: { year: number; onChange: (year: number) => void; from?: number }) {
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: LENGTH }, (_, index) => thisYear - index).filter((value) => value >= from)
  return (
    <select aria-label="Tahun pajak" value={year} onChange={(event) => onChange(Number(event.target.value))} className="h-9 rounded-md border border-input bg-background px-3 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring">
      {years.map((value) => <option key={value} value={value}>Tahun {value}</option>)}
    </select>
  )
}
