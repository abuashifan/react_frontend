import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { FormSection } from '@/components/shared/form/FormSection'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatTaxRate, taxRateOn } from '@/lib/tax'
import { formatDate, todayInputValue } from '@/lib/utils'
import type { Tax, TaxRate } from '@/types/tax.types'
import { useCompanySettingsMutations } from '../hooks/useCompanySettings'
import { useTaxes, useTaxMutations } from '../hooks/useTaxes'
import { TaxDialog } from './TaxDialog'

/** Status PKP dan daftar tarif PPN bertanggal. */
export function TaxSettingsTab() {
  const { toast } = useToast()
  const { can } = usePermission()
  const canEdit = can('settings.company.edit')
  const { data, isLoading, isError } = useTaxes()
  const { updateModules } = useCompanySettingsMutations()
  const { update, deleteRate } = useTaxMutations()
  const [dialog, setDialog] = useState<{ tax: Tax | null } | null>(null)
  const [deleting, setDeleting] = useState<{ tax: Tax; rate: TaxRate } | null>(null)

  const run = async (action: Promise<unknown>, success: string, failure: string) => {
    try {
      await action
      toast.success(success)
    } catch (error) { toast.error(getApiErrorMessage(error, failure)) }
  }

  const handleDelete = async () => {
    if (!deleting) return
    await run(deleteRate.mutateAsync({ id: deleting.tax.id, rateId: deleting.rate.id }), 'Tarif dihapus.', 'Gagal menghapus tarif.')
    setDeleting(null)
  }

  if (isLoading) return <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>
  if (isError || !data) return <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat pengaturan pajak. Muat ulang halaman.</div>

  const today = todayInputValue()
  return (
    <div className="space-y-4">
      <FormSection title="Status PKP" columns={1}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="company-taxable" className="text-[13px] font-medium text-[#24323a]">Perusahaan ini PKP (memungut PPN)</Label>
            <p className="mt-0.5 text-[12px] text-[#64748b]">
              Bila aktif, dokumen penjualan baru otomatis dicentang Kena PPN. Centangnya tetap bisa diubah di tiap dokumen. Dokumen pembelian dicentang sendiri, karena tergantung pemasoknya.
            </p>
          </div>
          <Switch
            id="company-taxable"
            checked={data.data.is_taxable_company}
            disabled={!canEdit || updateModules.isPending}
            onCheckedChange={(value) => void run(updateModules.mutateAsync({ tax_enabled: value }), 'Status PKP disimpan.', 'Gagal menyimpan status PKP.')}
          />
        </div>
      </FormSection>

      <FormSection title="Daftar Tarif PPN" columns={1}>
        <p className="text-[12px] text-[#64748b]">
          Bila aturan berubah, tambahkan tarif baru dengan tanggal mulainya. Isi persen yang dihitung dari harga jual: untuk barang biasa 11%, karena tarif resmi 12% dihitung dari 11/12 harga jual.
        </p>
        <div className="divide-y divide-[#e2e8f0] rounded-md border border-[#e2e8f0]">
          {data.data.taxes.map((tax) => {
            const current = taxRateOn(tax, today)
            return (
              <div key={tax.id} className="flex flex-col gap-2 p-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#24323a]">
                    {tax.name}
                    {tax.is_default && <span className="rounded-full bg-[#e6f2f4] px-2 py-0.5 text-[11px] font-medium text-[#326273]">Utama</span>}
                    {!tax.is_active && <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">Nonaktif</span>}
                  </div>
                  {tax.method === 'margin_included' && (
                    <p className="mt-1 text-[12px] text-[#64748b]">
                      Untuk LPG 3 kg. Dihitung dari selisih harga jual di atas HJE dan sudah termasuk di dalam harga, mis. tarif 1,1% menjadi 1,1/101,1 dari selisihnya. Pasang di Data Utama &gt; Produk.
                    </p>
                  )}
                  <ul className="mt-1 space-y-0.5 text-[12px] text-[#64748b]">
                    {tax.rates.map((rate) => (
                      <li key={rate.id} className="flex items-center gap-1.5 tabular-nums">
                        <span className={rate.id === current?.id ? 'font-semibold text-[#24323a]' : undefined}>
                          {formatTaxRate(rate.rate)} mulai {formatDate(rate.effective_from)}
                          {rate.id === current?.id && ' (berlaku sekarang)'}
                        </span>
                        {canEdit && tax.rates.length > 1 && (
                          <button type="button" aria-label={`Hapus tarif ${tax.name} ${formatTaxRate(rate.rate)}`} onClick={() => setDeleting({ tax, rate })} className="rounded p-1 text-[#94a3b8] hover:text-red-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ tax })}>Tarif Baru</Button>
                    {!tax.is_default && tax.is_active && tax.method === 'percent' && (
                      <Button type="button" variant="outline" size="sm" disabled={update.isPending} onClick={() => void run(update.mutateAsync({ id: tax.id, payload: { is_default: true } }), `${tax.name} jadi pajak utama.`, 'Gagal mengubah pajak utama.')}>Jadikan Utama</Button>
                    )}
                    {!tax.is_default && (
                      <Button type="button" variant="outline" size="sm" disabled={update.isPending} onClick={() => void run(update.mutateAsync({ id: tax.id, payload: { is_active: !tax.is_active } }), tax.is_active ? `${tax.name} dinonaktifkan.` : `${tax.name} diaktifkan.`, 'Gagal mengubah status pajak.')}>
                        {tax.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {canEdit && (
          <div className="flex justify-end">
            <Button type="button" onClick={() => setDialog({ tax: null })} className="h-9 bg-[#5c9ead] px-5 text-[13px] hover:bg-[#4a8a9b]">Tambah Jenis PPN</Button>
          </div>
        )}
      </FormSection>

      <TaxDialog open={dialog !== null} onClose={() => setDialog(null)} tax={dialog?.tax ?? null} />
      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
        title="Hapus Tarif"
        description={deleting && `Tarif ${formatTaxRate(deleting.rate.rate)} mulai ${formatDate(deleting.rate.effective_from)} dihapus dari ${deleting.tax.name}. Dokumen yang sudah tersimpan tidak berubah.`}
        confirmLabel="Hapus"
        variant="destructive"
        isLoading={deleteRate.isPending}
      />
    </div>
  )
}
