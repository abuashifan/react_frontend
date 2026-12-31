import { formatCurrency } from '@/lib/utils'
import { formatPercent } from '../lib/corporateTax'
import { minusCurrency } from '../lib/taxFormat'
import type { CorporateYear } from '../types/corporateTax.types'
import { TaxRuleList, TaxStepList, type TaxStep } from './TaxSteps'

function buildSteps(data: CorporateYear): TaxStep[] {
  const { profit, tariff } = data
  const steps: TaxStep[] = [
    { label: 'Pendapatan di pembukuan', detail: 'Setelah retur dan potongan, tanpa PPN.', amount: formatCurrency(profit.revenue) },
    { label: 'Dikurangi beban di pembukuan', detail: 'Semua beban, kecuali PPh Badan sendiri.', amount: minusCurrency(profit.expense) },
  ]
  if (profit.outside) steps.push({ label: profit.outside > 0 ? 'Ditambah laba di luar Finlite' : 'Dikurangi rugi di luar Finlite', amount: formatCurrency(profit.outside) })
  steps.push(
    { label: 'Laba sebelum pajak', amount: formatCurrency(profit.total), strong: true },
    { label: 'Ditambah koreksi penambah', detail: 'Biaya yang tidak diakui pajak.', amount: formatCurrency(data.positive_corrections) },
    { label: 'Dikurangi koreksi pengurang', detail: 'Pendapatan yang tidak dihitung lagi, dan biaya menurut pajak yang lebih besar.', amount: formatCurrency(data.negative_corrections) },
    { label: data.net_income < 0 ? 'Rugi menurut pajak' : 'Laba menurut pajak', amount: formatCurrency(data.net_income), strong: true },
  )
  if (data.loss_used) steps.push({ label: 'Dikurangi rugi tahun lalu', detail: 'Rugi tertua dipakai lebih dulu, paling lama 5 tahun.', amount: minusCurrency(data.loss_used) })
  steps.push({ label: 'Laba kena pajak', detail: 'Dibulatkan ke bawah ke ribuan.', amount: formatCurrency(tariff.taxable), strong: true })
  if (tariff.facility_taxable > 0) {
    steps.push({
      label: `Bagian yang memakai tarif ${formatPercent(tariff.facility_rate)}`,
      detail: tariff.normal_taxable > 0
        ? `Omzet setahun ${formatCurrency(data.turnover)}, tidak lebih dari Rp50 miliar. Bagian laba dari Rp4,8 miliar omzet pertama mendapat potongan tarif 50%: ${formatCurrency(tariff.facility_taxable)} x ${formatPercent(tariff.facility_rate)}.`
        : `Omzet setahun ${formatCurrency(data.turnover)}, tidak lebih dari Rp4,8 miliar, jadi semua laba mendapat potongan tarif 50%.`,
      amount: formatCurrency(tariff.facility_tax),
    })
  }
  if (tariff.normal_taxable > 0) {
    steps.push({ label: `Bagian yang memakai tarif ${formatPercent(tariff.rate)}`, detail: `${formatCurrency(tariff.normal_taxable)} x ${formatPercent(tariff.rate)}.`, amount: formatCurrency(tariff.normal_tax) })
  }
  steps.push({ label: 'PPh Badan setahun', amount: formatCurrency(tariff.tax), strong: true })
  const others = data.credit_total - data.installments_paid
  if (others) steps.push({ label: 'Dikurangi pajak yang sudah dipotong pihak lain', detail: 'Rinciannya di Pajak yang Sudah Dibayar.', amount: minusCurrency(others) })
  if (data.installments_paid) steps.push({ label: 'Dikurangi angsuran PPh 25 yang sudah disetor', amount: minusCurrency(data.installments_paid) })
  steps.push({ label: data.payable < 0 ? 'Lebih bayar' : 'Kurang bayar (PPh 29)', amount: formatCurrency(Math.abs(data.payable)), strong: true })
  return steps
}

/** Dari laba pembukuan sampai kurang bayar, lalu peraturan yang dipakai. */
export function CorporateCalculationSteps({ data }: { data: CorporateYear }) {
  return (
    <>
      <TaxStepList steps={buildSteps(data)} />
      <TaxRuleList rules={data.rules} />
    </>
  )
}

/** Angsuran PPh 25 tahun berikutnya menurut hitungan tahun ini. */
export function NextInstallmentSteps({ data }: { data: CorporateYear }) {
  const next = data.next_installment
  return (
    <TaxStepList steps={[
      { label: 'Laba menurut pajak yang rutin', detail: data.settings.irregular_income > 0 ? `Tanpa penghasilan tidak teratur ${formatCurrency(data.settings.irregular_income)}.` : 'Penghasilan yang tidak rutin, misalnya untung menjual aset, bisa dikeluarkan di Isian Tambahan.', amount: formatCurrency(next.base) },
      ...(next.loss ? [{ label: 'Dikurangi rugi yang masih bisa dipakai', amount: minusCurrency(next.loss) }] : []),
      { label: 'PPh setahun dengan tarif yang sama', detail: `Laba kena pajak ${formatCurrency(next.taxable)}.`, amount: formatCurrency(next.tax) },
      { label: 'Dikurangi pajak yang dipotong pihak lain', detail: 'Angsuran PPh 25 yang sudah disetor tidak ikut dikurangkan.', amount: minusCurrency(next.credits) },
      { label: `Angsuran per bulan tahun ${data.year + 1}`, detail: `Dibagi ${next.months} bulan.`, amount: formatCurrency(next.monthly), strong: true },
    ]} />
  )
}
