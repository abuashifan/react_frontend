import { formatTaxRate } from '@/lib/tax'
import { formatCurrency } from '@/lib/utils'
import { formatPeriod, minusCurrency as minus } from '../lib/taxFormat'
import type { UmkmMonth } from '../types/umkmTax.types'
import { TaxRuleList, TaxStepList, type TaxStep } from './TaxSteps'

function buildSteps(month: UmkmMonth): TaxStep[] {
  const sum = (line: string) => month.breakdown.filter((row) => row.line === line).reduce((total, row) => total + row.amount, 0)
  const monthName = formatPeriod(month.period)
  const steps: TaxStep[] = [{ label: 'Omzet usaha di Finlite', detail: 'Sebelum PPN dan sebelum potongan.', amount: formatCurrency(sum('turnover')) }]
  if (month.deduct_returns) steps.push({ label: 'Retur penjualan', detail: 'Dikurangkan sesuai Pengaturan Omzet.', amount: formatCurrency(sum('returns')) })
  if (month.outside_turnover) steps.push({ label: 'Ditambah omzet di luar Finlite', amount: formatCurrency(month.outside_turnover) })
  if (month.excluded_turnover) steps.push({ label: 'Dikurangi omzet yang tidak kena 0,5%', amount: minus(month.excluded_turnover) })
  steps.push({ label: `Omzet ${monthName}`, amount: formatCurrency(month.turnover), strong: true })

  if (month.free_limit !== null) {
    steps.push(
      { label: 'Omzet sejak Januari sampai bulan sebelumnya', amount: formatCurrency(month.cumulative_before) },
      {
        label: 'Bagian yang bebas pajak bulan ini',
        detail: `Untuk orang pribadi, ${formatCurrency(month.free_limit)} pertama dalam setahun tidak kena pajak. Sisa bebas sebelum bulan ini ${formatCurrency(Math.max(0, month.free_limit - month.cumulative_before))}.`,
        amount: minus(month.free_used),
      },
    )
  }
  steps.push(
    { label: 'Omzet yang kena pajak', amount: formatCurrency(month.taxable), strong: true },
    { label: 'Tarif', amount: month.rate === null ? 'Belum ada' : formatTaxRate(month.rate) },
    { label: 'PPh final', detail: `${formatCurrency(month.taxable)} x ${formatTaxRate(month.rate ?? 0)}, dibulatkan ke rupiah terdekat.`, amount: formatCurrency(month.tax), strong: true },
  )
  if (month.withheld_tax) steps.push({ label: 'Dikurangi yang sudah dipotong pembeli', amount: minus(month.withheld_tax) })
  steps.push({ label: 'Harus disetor sendiri', amount: formatCurrency(month.due), strong: true })

  return steps
}

/** Rumus langkah demi langkah dengan angka bulan itu, lalu peraturan yang dipakai. */
export function UmkmCalculationSteps({ month }: { month: UmkmMonth }) {
  return (
    <>
      <TaxStepList steps={buildSteps(month)} />
      {month.over_withheld > 0 && (
        <p className="text-[12px] text-amber-800">
          Potongan pembeli lebih besar {formatCurrency(month.over_withheld)} dari pajak bulan ini. Finlite tidak memindahkannya ke bulan lain. Tanyakan ke konsultan pajak cara memakainya.
        </p>
      )}
      <TaxRuleList rules={month.rules} />
    </>
  )
}
