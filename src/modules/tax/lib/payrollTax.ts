import { formatTaxRate } from '@/lib/tax'
import { formatCurrency } from '@/lib/utils'
import type { TaxStep } from '../components/TaxSteps'
import type { AnnualPayrollCalculation, EmployeeKind, PayrollJournalMode, PayrollRow, PayrollStatus, TaxLayer } from '../types/payrollTax.types'
import { minusCurrency } from './taxFormat'

export const KIND_LABELS: Record<EmployeeKind, string> = {
  permanent: 'Pegawai tetap', monthly: 'Tidak tetap, dibayar bulanan', daily: 'Harian atau borongan', non_employee: 'Bukan pegawai',
}

export const KIND_HINTS: Record<EmployeeKind, string> = {
  permanent: 'Digaji rutin, dengan atau tanpa kontrak. Pajaknya dihitung ulang setahun di bulan Desember atau bulan gaji terakhir.',
  monthly: 'Pekerja lepas yang dibayar sebulan sekali. Pajaknya dihitung tiap bulan, tanpa hitung ulang di akhir tahun.',
  daily: 'Dibayar per hari, per minggu, atau per borongan. Pajaknya mengikuti rata-rata upah sehari.',
  non_employee: 'Orang pribadi yang dibayar untuk jasanya, misalnya desainer lepas, konsultan, atau tukang dengan kontrak sendiri. Jasa dari perusahaan dipotong PPh 23, bukan di sini.',
}

/** Sebutan pembayaran menurut jenis penerimanya. */
export const PAY_LABELS: Record<EmployeeKind, string> = { permanent: 'Gaji', monthly: 'Gaji', daily: 'Upah', non_employee: 'Imbalan' }

export const STATUS_LABELS: Record<PayrollStatus, { label: string; className: string }> = {
  empty: { label: 'Belum diisi', className: 'bg-[#f1f5f9] text-[#64748b]' },
  draft: { label: 'Draf', className: 'bg-amber-50 text-amber-800' },
  posted: { label: 'Belum disetor', className: 'bg-amber-50 text-amber-800' },
  partial: { label: 'Kurang setor', className: 'bg-amber-50 text-amber-800' },
  paid: { label: 'Sudah disetor', className: 'bg-emerald-50 text-emerald-700' },
  nil: { label: 'Tidak perlu setor', className: 'bg-[#f1f5f9] text-[#475569]' },
}

export const JOURNAL_LABELS: Record<PayrollJournalMode, { label: string; hint: string }> = {
  full: { label: 'Gaji dan PPh 21', hint: 'Pilih ini bila gaji bulan ini belum dicatat di mana pun. Finlite mencatat beban gaji, utang PPh 21, potongan, dan uang yang dibayarkan.' },
  tax_only: { label: 'PPh 21 saja', hint: 'Pilih ini bila gaji bersih yang dibayarkan sudah dicatat sendiri, misalnya lewat Pembayaran Lainnya. Finlite hanya menambah beban dan utang PPh 21.' },
  none: { label: 'Tanpa jurnal', hint: 'Pilih ini bila gaji, potongan, dan utang PPh 21 sudah dijurnal sendiri. Finlite hanya menghitung dan mengingatkan.' },
}

const layerSteps = (layers: TaxLayer[]): TaxStep[] => layers.map((layer, index) => ({
  label: `${index === 0 ? 'Lapisan pertama' : 'Lapisan berikutnya'} ${formatTaxRate(layer.rate)}`, detail: `${formatCurrency(layer.amount)} x ${formatTaxRate(layer.rate)}.`, amount: formatCurrency(layer.tax),
}))

function bracketText({ above, up_to }: { above: number; up_to: number | null }): string {
  if (up_to === null) return `di atas ${formatCurrency(above)}`
  return above === 0 ? `sampai ${formatCurrency(up_to)}` : `di atas ${formatCurrency(above)} sampai ${formatCurrency(up_to)}`
}

function incomeSteps(row: PayrollRow): TaxStep[] {
  const parts: [string, number, string?][] = [
    [PAY_LABELS[row.kind], row.salary], ['Tunjangan dan lembur', row.allowance], ['Bonus atau THR', row.bonus],
    ['Premi asuransi dibayar perusahaan', row.insurance, 'Tidak dibayarkan ke karyawan, tetapi ikut dihitung pajaknya.'], ['Natura', row.in_kind, 'Barang atau fasilitas yang kena pajak.'],
    ['Tunjangan pajak dari perusahaan', row.tax_allowance, 'Sama besar dengan pajaknya, supaya gaji bersih tidak berkurang.'],
  ]
  const filled = parts.filter(([, amount]) => amount !== 0)
  return [
    ...filled.map(([name, amount, detail]) => ({ label: name, detail, amount: formatCurrency(amount) })),
    ...(filled.length === 1 ? [] : [{ label: 'Penghasilan bruto bulan ini', amount: formatCurrency(row.gross), strong: true }]),
  ]
}

function annualSteps(annual: AnnualPayrollCalculation, row: PayrollRow): TaxStep[] {
  const surcharge = row.calculation.without_tax_id
  const steps: TaxStep[] = [
    {
      label: 'Penghasilan bruto setahun',
      detail: `Dari ${annual.months} bulan gaji, termasuk bulan ini.${annual.parts.outside > 0 ? ` Termasuk ${formatCurrency(annual.parts.outside)} sebelum memakai Finlite.` : ''}`,
      amount: formatCurrency(annual.gross), strong: true,
    },
    { label: 'Dikurangi biaya jabatan', detail: `5% dari bruto, paling banyak Rp500.000 sebulan (${annual.months} bulan) dan Rp6.000.000 setahun.`, amount: minusCurrency(annual.occupation) },
  ]
  if (annual.pension) steps.push({ label: 'Dikurangi iuran pensiun atau JHT', detail: 'Hanya yang dibayar karyawan sendiri.', amount: minusCurrency(annual.pension) })
  if (annual.zakat) steps.push({ label: 'Dikurangi zakat lewat perusahaan', amount: minusCurrency(annual.zakat) })
  steps.push({ label: 'Penghasilan neto', amount: formatCurrency(annual.net), strong: true })
  if (annual.annualized) steps.push({ label: 'Disetahunkan', detail: `${formatCurrency(annual.net)} x 12 / ${annual.months} bulan, karena kewajiban pajaknya hanya sebagian tahun.`, amount: formatCurrency(annual.yearly_net) })
  if (annual.prior_net) steps.push({ label: 'Ditambah neto dari tempat kerja sebelumnya', detail: 'Dari bukti potong BPA1 yang diserahkan karyawan.', amount: formatCurrency(annual.prior_net) })
  steps.push(
    { label: `Dikurangi PTKP ${row.ptkp_status}`, detail: 'Bagian penghasilan yang tidak kena pajak, menurut keadaan keluarga per 1 Januari.', amount: minusCurrency(annual.ptkp) },
    { label: 'Penghasilan kena pajak', detail: 'Dibulatkan ke bawah ke ribuan.', amount: formatCurrency(annual.taxable), strong: true },
    ...layerSteps(annual.layers),
  )
  if (surcharge) steps.push({ label: 'Ditambah 20% karena tanpa NIK atau NPWP', amount: formatCurrency(annual.full_year_tax) })
  if (annual.annualized) steps.push({ label: 'Pajak untuk bagian tahunnya', detail: `${formatCurrency(annual.full_year_tax)} x ${annual.months} / 12.`, amount: formatCurrency(annual.tax) })
  steps.push({ label: 'PPh 21 setahun', amount: formatCurrency(annual.tax), strong: true })
  if (annual.prior_tax) steps.push({ label: 'Dikurangi pajak di tempat kerja sebelumnya', amount: minusCurrency(annual.prior_tax) })
  steps.push({ label: 'Dikurangi yang sudah dipotong bulan-bulan sebelumnya', detail: annual.outside_tax ? `Termasuk ${formatCurrency(annual.outside_tax)} sebelum memakai Finlite.` : undefined, amount: minusCurrency(annual.withheld) })
  return steps
}

/** Rumus PPh 21 satu orang, dari gaji sampai pajaknya. */
export function payrollSteps(row: PayrollRow): TaxStep[] {
  const { calculation } = row
  const surcharge: TaxStep[] = calculation.without_tax_id && row.tax !== 0 ? [{ label: 'Pajak ditambah 20%', detail: 'Karena NIK atau NPWP belum diisi.', amount: 'x 120%' }] : []
  const result: TaxStep = row.tax < 0
    ? { label: 'Kelebihan yang dikembalikan ke karyawan', amount: formatCurrency(-row.tax), strong: true }
    : { label: 'PPh 21 bulan ini', amount: formatCurrency(row.tax), strong: true }

  switch (calculation.method) {
    case 'ter_monthly':
      return [...incomeSteps(row), { label: `Tarif efektif kategori ${calculation.category}`, detail: `Status ${row.ptkp_status}, bruto ${bracketText(calculation.bracket)}. Tarif ini dikalikan ke seluruh bruto.`, amount: formatTaxRate(calculation.rate) }, ...surcharge, result]
    case 'ter_daily':
      return [...incomeSteps(row), { label: 'Rata-rata sehari', detail: `Dibagi ${calculation.days} hari kerja.`, amount: formatCurrency(calculation.daily_average) }, { label: 'Tarif efektif harian', detail: `Upah sehari ${bracketText(calculation.bracket)}. Tarif ini dikalikan ke seluruh upah.`, amount: formatTaxRate(calculation.rate) }, ...surcharge, result]
    case 'daily_progressive':
      return [
        ...incomeSteps(row), { label: 'Rata-rata sehari', detail: `Dibagi ${calculation.days} hari kerja. Di atas batas tarif harian, jadi memakai tarif berlapis.`, amount: formatCurrency(calculation.daily_average) },
        { label: 'Dasar pajak sehari', detail: `${formatTaxRate(calculation.base_percent)} dari upah sehari.`, amount: formatCurrency(calculation.base) }, ...layerSteps(calculation.layers), { label: 'Dikalikan hari kerja', amount: `x ${calculation.days}` }, ...surcharge, result,
      ]
    case 'service':
      return [
        ...incomeSteps(row), ...(calculation.excluded > 0 ? [{ label: 'Dikurangi bahan atau upah orang lain', detail: 'Harus ada kontrak dan buktinya.', amount: minusCurrency(calculation.excluded) }] : []),
        { label: 'Dasar pajak', detail: `${formatTaxRate(calculation.base_percent)} dari imbalannya.`, amount: formatCurrency(calculation.base) }, ...layerSteps(calculation.layers), ...surcharge, result,
      ]
    case 'final':
      return [...annualSteps(calculation.annual, row), result]
  }
}

const SOURCES: Record<PayrollRow['calculation']['method'], string> = {
  ter_monthly: 'PP 58/2023 dan PMK 168/2023 Pasal 15 dan 16.', ter_daily: 'PP 58/2023 Lampiran huruf D dan PMK 168/2023 Pasal 12.', daily_progressive: 'UU PPh Pasal 17 dan PMK 168/2023 Pasal 12 ayat 2.',
  service: 'UU PPh Pasal 17 dan PMK 168/2023 Pasal 12 ayat 3.', final: 'UU PPh Pasal 17 dan PMK 168/2023 Pasal 10 dan 15.',
}
export const payrollSource = (row: PayrollRow): string => SOURCES[row.calculation.method]
