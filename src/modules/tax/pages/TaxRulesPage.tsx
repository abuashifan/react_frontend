import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { formatTaxRate } from '@/lib/tax'
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import { useTaxRules } from '../hooks/useTaxProfile'
import type { TaxRule, TaxRuleCategory } from '../types/tax.types'

const CATEGORIES: { key: TaxRuleCategory; title: string }[] = [
  { key: 'pph_final_umkm', title: 'PPh Final UMKM' },
  { key: 'pph_23', title: 'PPh 23' },
  { key: 'pph_4_2', title: 'PPh 4(2)' },
  { key: 'pph_badan', title: 'PPh Badan' },
]

function formatValue(rule: TaxRule): string {
  if (rule.unit === 'percent') return formatTaxRate(rule.value)
  if (rule.unit === 'amount') return formatCurrency(rule.value)
  return `${formatNumber(rule.value)} kali`
}

/** Tarif pajak penghasilan yang berlaku hari ini, sama untuk semua perusahaan. */
export default function TaxRulesPage() {
  const { data, isLoading, isError } = useTaxRules()
  const rules = data?.data ?? []

  return (
    <WorkspaceLayout title="Tarif Pajak" breadcrumb={[{ label: 'Pajak' }, { label: 'Tarif Pajak' }]}>
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat tarif pajak. Muat ulang halaman.</div>}
      {rules.length > 0 && (
        <div className="space-y-4">
          <p className="text-[12px] text-[#64748b]">
            Tarif yang berlaku hari ini. Daftar ini dikelola penyedia aplikasi dan berlaku untuk semua perusahaan. Tarif PPN ada di Data Utama &gt; Produk, bagian Jenis PPN.
          </p>
          {rules.some((rule) => rule.reviewed_at === null) && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
              Angka di bawah belum diperiksa konsultan pajak. Cocokkan dengan peraturannya sebelum dipakai melapor.
            </div>
          )}
          {CATEGORIES.map(({ key, title }) => (
            <FormSection key={key} title={title} columns={1}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[13px]">
                  <thead>
                    <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
                      <th className="py-2 pr-3 font-semibold">Untuk</th>
                      <th className="w-36 py-2 pr-6 text-right font-semibold">Nilai</th>
                      <th className="w-32 py-2 pr-3 font-semibold">Berlaku Mulai</th>
                      <th className="w-56 py-2 font-semibold">Dasar Hukum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.filter((rule) => rule.category === key).map((rule) => (
                      <tr key={rule.id} className="border-b border-[#f1f5f9] text-[#24323a] last:border-0">
                        <td className="py-2 pr-3">{rule.name}</td>
                        <td className="py-2 pr-6 text-right font-medium tabular-nums">{formatValue(rule)}</td>
                        <td className="py-2 pr-3 tabular-nums">{formatDate(rule.effective_from)}</td>
                        <td className="py-2 text-[#64748b]">{rule.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FormSection>
          ))}
        </div>
      )}
    </WorkspaceLayout>
  )
}
