import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatTaxRate, taxRateOn } from '@/lib/tax'
import { formatDate, todayInputValue } from '@/lib/utils'
import { useTaxMutations } from '@/modules/settings/hooks/useTaxes'
import type { Tax, TaxRate } from '@/types/tax.types'
import { TaxDialog } from './TaxDialog'

interface TaxRatesDialogProps {
  open: boolean
  onClose: () => void
  taxes: Tax[]
}

/** Jenis PPN beserta tarif bertanggalnya, dibuka dari data produk. Satu jenis dipakai bersama banyak produk. */
export function TaxRatesDialog({ open, onClose, taxes }: TaxRatesDialogProps) {
  const { toast } = useToast()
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

  const today = todayInputValue()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[640px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
          <DialogTitle className="pr-6 text-[14px] font-semibold text-white">Tarif PPN</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 p-4">
          <p className="text-[12px] text-[#64748b]">
            Perubahan di sini berlaku untuk semua produk yang memakai jenis PPN itu. Bila aturan berubah, tambahkan tarif baru dengan tanggal mulainya. Isi persen yang dihitung dari harga jual: untuk barang biasa 11%, karena tarif resmi 12% dihitung dari 11/12 harga jual.
          </p>
          <div className="divide-y divide-[#e2e8f0] rounded-md border border-[#e2e8f0]">
            {taxes.map((tax) => {
              const current = taxRateOn(tax, today)
              return (
                <div key={tax.id} className="flex flex-col gap-2 p-3 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#24323a]">
                      {tax.name}
                      {tax.is_default && <span className="rounded-full bg-[#e6f2f4] px-2 py-0.5 text-[11px] font-medium text-[#326273]">Bawaan produk</span>}
                      {!tax.is_active && <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">Nonaktif</span>}
                    </div>
                    {tax.method === 'margin_included' && (
                      <p className="mt-1 text-[12px] text-[#64748b]">
                        Untuk LPG 3 kg. Dihitung dari selisih harga jual di atas HJE dan sudah termasuk di dalam harga, mis. tarif 1,1% menjadi 1,1/101,1 dari selisihnya.
                      </p>
                    )}
                    <ul className="mt-1 space-y-0.5 text-[12px] text-[#64748b]">
                      {tax.rates.map((rate) => (
                        <li key={rate.id} className="flex items-center gap-1.5 tabular-nums">
                          <span className={rate.id === current?.id ? 'font-semibold text-[#24323a]' : undefined}>
                            {formatTaxRate(rate.rate)} mulai {formatDate(rate.effective_from)}
                            {rate.id === current?.id && ' (berlaku sekarang)'}
                          </span>
                          {tax.rates.length > 1 && (
                            <button type="button" aria-label={`Hapus tarif ${tax.name} ${formatTaxRate(rate.rate)}`} onClick={() => setDeleting({ tax, rate })} className="rounded p-1 text-[#94a3b8] hover:text-red-600">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ tax })}>Tarif Baru</Button>
                    {!tax.is_default && (
                      <Button type="button" variant="outline" size="sm" disabled={update.isPending} onClick={() => void run(update.mutateAsync({ id: tax.id, payload: { is_active: !tax.is_active } }), tax.is_active ? `${tax.name} dinonaktifkan.` : `${tax.name} diaktifkan.`, 'Gagal mengubah status pajak.')}>
                        {tax.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
          <Button type="button" variant="outline" onClick={() => setDialog({ tax: null })}>Tambah Jenis PPN</Button>
          <Button type="button" onClick={onClose}>Selesai</Button>
        </DialogFooter>
      </DialogContent>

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
    </Dialog>
  )
}
