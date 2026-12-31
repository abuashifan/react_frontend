import { useState } from 'react'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FormSection } from '@/components/shared/form/FormSection'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useSaveFiscalAccounts, useSaveFiscalAssets } from '../hooks/useCorporateTax'
import { fiscalAmount, formatPercent, GROUP_LABELS } from '../lib/corporateTax'
import type { CorporateYear, FiscalAccount, FiscalAsset } from '../types/corporateTax.types'
import { FiscalAccountDialog, FiscalAssetDialog } from './FiscalChoiceDialogs'

const HEAD = 'border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]'
const ROW = 'border-b border-[#f1f5f9] align-top text-[#24323a]'
const Guess = () => <span className="ml-1 whitespace-nowrap text-[11px] text-amber-700">(tebakan)</span>

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" aria-label={label} onClick={onClick}>Ubah</Button>
}

/** Tebakan yang sudah benar disimpan sekaligus, tanpa membuka satu per satu. */
function ConfirmGuesses({ count, onConfirm, isPending }: { count: number; onConfirm: () => Promise<unknown>; isPending: boolean }) {
  const { toast } = useToast()
  const confirm = async () => {
    try {
      await onConfirm()
      toast.success('Tebakan disimpan sebagai pilihan Anda.')
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan.'))
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
      <span>{count} baris masih tebakan sistem. Periksa dulu, ubah yang salah, lalu tandai sisanya sudah benar.</span>
      <Button type="button" variant="outline" className="h-8 shrink-0 text-[12px]" disabled={isPending} onClick={() => void confirm()}>Tandai Sudah Benar</Button>
    </div>
  )
}

/** Semua akun laba rugi dengan nilainya menurut pembukuan dan menurut pajak. */
export function FiscalAccountTable({ data }: { data: CorporateYear }) {
  const { can } = usePermission()
  const [selected, setSelected] = useState<FiscalAccount | null>(null)
  const save = useSaveFiscalAccounts(data.year)
  const canEdit = can('tax.corporate.edit')
  const guesses = data.accounts.filter((account) => account.is_guess)
  const labels = new Map(data.codes.map((code) => [code.code, code.label]))

  return (
    <FormSection title={`Nilai Akun di Pembukuan dan Menurut Pajak ${data.year}`} columns={1}>
      {data.accounts.length === 0 ? <EmptyState title="Belum ada pendapatan atau beban" description={`Terisi dari transaksi tahun ${data.year} yang sudah diposting.`} /> : (
        <>
          {canEdit && guesses.length > 0 && (
            <ConfirmGuesses count={guesses.length} isPending={save.isPending} onConfirm={() => save.mutateAsync(guesses.map(({ id, correction_code, percent }) => ({ account_id: id, correction_code, percent })))} />
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className={HEAD}>
                  <th className="py-2 pr-3 font-semibold">Akun</th>
                  <th className="py-2 pr-4 text-right font-semibold">Di Pembukuan</th>
                  <th className="py-2 pr-4 font-semibold">Koreksi</th>
                  <th className="py-2 pr-4 text-right font-semibold">Menurut Pajak</th>
                  {canEdit && <th className="py-2"><span className="sr-only">Aksi</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.accounts.map((account) => (
                  <tr key={account.id} className={ROW}>
                    <td className="py-2 pr-3">
                      <span className="tabular-nums text-[#64748b]">{account.code}</span> {account.name}
                      <span className="block text-[12px] text-[#64748b]">{account.type === 'revenue' ? 'Pendapatan' : 'Beban'}</span>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(account.amount)}</td>
                    <td className="max-w-[260px] py-2 pr-4">
                      {account.correction_code === null ? <span className="text-[#64748b]">Tidak ada</span> : (
                        <>
                          {account.correction_code} {labels.get(account.correction_code)}{account.is_guess && <Guess />}
                          <span className="block text-[12px] tabular-nums text-[#64748b]">{account.percent < 100 && `${formatPercent(account.percent)}, `}{formatCurrency(Math.abs(account.correction))}</span>
                        </>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(fiscalAmount(account))}</td>
                    {canEdit && <td className="py-2 text-right"><EditButton label={`Ubah perlakuan pajak ${account.name}`} onClick={() => setSelected(account)} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-[#64748b]">
            Akun tanpa koreksi dianggap diakui pajak seluruhnya. Selisih penyusutan aset tetap dihitung di tab Penyusutan Pajak, jadi akun beban penyusutan tidak perlu dikoreksi di sini.
          </p>
        </>
      )}
      {selected && <FiscalAccountDialog data={data} account={selected} onClose={() => setSelected(null)} />}
    </FormSection>
  )
}

/** Penyusutan tiap aset menurut pajak, dibandingkan dengan yang sudah diposting di pembukuan. */
export function FiscalAssetTable({ data }: { data: CorporateYear }) {
  const { can } = usePermission()
  const [selected, setSelected] = useState<FiscalAsset | null>(null)
  const save = useSaveFiscalAssets(data.year)
  const canEdit = can('tax.corporate.edit')
  const guesses = data.assets.filter((asset) => asset.is_guess)
  const total = (key: 'fiscal_depreciation' | 'booked_depreciation') => data.assets.reduce((sum, asset) => sum + asset[key], 0)

  return (
    <FormSection title={`Penyusutan Aset Menurut Pajak ${data.year}`} columns={1}>
      {data.assets.length === 0 ? <EmptyState title="Belum ada aset tetap" description="Terisi dari menu Aset Tetap." /> : (
        <>
          {canEdit && guesses.length > 0 && (
            <ConfirmGuesses count={guesses.length} isPending={save.isPending} onConfirm={() => save.mutateAsync(guesses.map(({ id, fiscal_group, method }) => ({ fixed_asset_id: id, fiscal_group, method })))} />
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead>
                <tr className={HEAD}>
                  <th className="py-2 pr-3 font-semibold">Aset</th>
                  <th className="py-2 pr-4 font-semibold">Kelompok Pajak</th>
                  <th className="py-2 pr-4 text-right font-semibold">Nilai Awal Tahun</th>
                  <th className="py-2 pr-4 text-right font-semibold">Penyusutan Pajak</th>
                  <th className="py-2 pr-4 text-right font-semibold">Penyusutan Pembukuan</th>
                  <th className="py-2 pr-4 text-right font-semibold">Nilai Akhir Tahun</th>
                  {canEdit && <th className="py-2"><span className="sr-only">Aksi</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.assets.map((asset) => (
                  <tr key={asset.id} className={ROW}>
                    <td className="py-2 pr-3">
                      {asset.name}
                      <span className="block text-[12px] tabular-nums text-[#64748b]">{asset.number}, {formatDate(asset.acquired_on)}, {formatCurrency(asset.cost)}</span>
                    </td>
                    <td className="max-w-[220px] py-2 pr-4">
                      {GROUP_LABELS[asset.fiscal_group]}{asset.is_guess && <Guess />}
                      {asset.life !== null && <span className="block text-[12px] text-[#64748b]">{asset.method === 'declining_balance' ? 'Saldo menurun' : 'Garis lurus'}{asset.months > 0 && asset.months < 12 && `, ${asset.months} bulan`}</span>}
                      {asset.is_disposed && <span className="block text-[12px] tabular-nums text-[#64748b]">Dilepas tahun ini. {asset.fiscal_gain < 0 ? 'Rugi' : 'Untung'} menurut pajak {formatCurrency(Math.abs(asset.fiscal_gain))}, di pembukuan {asset.booked_gain < 0 ? 'rugi' : 'untung'} {formatCurrency(Math.abs(asset.booked_gain))}.</span>}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(asset.opening_value)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(asset.fiscal_depreciation)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(asset.booked_depreciation)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(asset.closing_value)}</td>
                    {canEdit && <td className="py-2 text-right"><EditButton label={`Ubah penyusutan pajak ${asset.name}`} onClick={() => setSelected(asset)} /></td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold text-[#24323a]">
                  <td className="py-2 pr-3" colSpan={3}>Jumlah</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(total('fiscal_depreciation'))}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(total('booked_depreciation'))}</td>
                  <td colSpan={canEdit ? 2 : 1} />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-[12px] text-[#64748b]">
            Pajak punya masa manfaat sendiri, jadi penyusutannya bisa berbeda dari pembukuan. Selisihnya otomatis menjadi koreksi. Aset yang dilepas tidak disusutkan lagi di tahun itu: sisa nilainya langsung menjadi biaya, dan harga jualnya menjadi pendapatan.
          </p>
        </>
      )}
      {selected && <FiscalAssetDialog data={data} asset={selected} onClose={() => setSelected(null)} />}
    </FormSection>
  )
}
