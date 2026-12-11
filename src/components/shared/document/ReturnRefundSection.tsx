import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FieldError } from '@/components/shared/form/FieldError'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'

export interface ReturnRefundRow {
  id: number
  refund_date: string
  amount: number | string
  status: string
  notes?: string | null
  void_reason?: string | null
  cash_bank_account?: { account_code?: string; account_name?: string } | null
}

export interface ReturnRefundInput {
  refund_date: string
  amount: number
  cash_bank_account_id: number
  notes: string | null
}

interface ReturnRefundSectionProps {
  /** `out` = kita membayar ke pelanggan (retur penjualan). `in` = kita menerima dari pemasok (retur pembelian). */
  direction: 'out' | 'in'
  refundable: number
  refunded: number
  refunds: ReturnRefundRow[]
  canRecord: boolean
  canVoid: boolean
  onRecord: (input: ReturnRefundInput) => Promise<void>
  onVoid: (refundId: number, reason: string) => Promise<void>
}

/**
 * Uang untuk retur dari faktur/tagihan yang sudah dibayar. Nilai retur yang melebihi sisa tagihan menjadi
 * kelebihan bayar; bagian ini menunjukkan sisanya dan mencatat uang yang dikembalikan (kas/bank).
 * Tidak tampil bila tidak ada kelebihan bayar dan belum ada catatan pengembalian.
 */
export function ReturnRefundSection({ direction, refundable, refunded, refunds, canRecord, canVoid, onRecord, onVoid }: ReturnRefundSectionProps) {
  const { toast } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [voidId, setVoidId] = useState<number | null>(null)
  const [date, setDate] = useState(todayInputValue())
  const [amount, setAmount] = useState(0)
  const [accountId, setAccountId] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const out = direction === 'out'
  const party = out ? 'pelanggan' : 'pemasok'
  const rows = refunds.filter((row) => row.status !== 'void')
  if (refundable <= 0.004 && rows.length === 0 && refunds.length === 0) return null

  const amountError = amount > refundable + 0.004 ? `Maksimal ${formatCurrency(refundable)}.` : amount <= 0 ? 'Isi jumlah lebih dari 0.' : undefined

  const openDialog = () => {
    setDate(todayInputValue())
    setAmount(refundable)
    setAccountId(null)
    setNotes('')
    setDialogOpen(true)
  }

  const submit = async () => {
    if (amountError || accountId === null) return
    setBusy(true)
    try {
      await onRecord({ refund_date: date, amount, cash_bank_account_id: accountId, notes: notes.trim() || null })
      toast.success('Pengembalian dana dicatat.')
      setDialogOpen(false)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal mencatat pengembalian dana.'))
    } finally {
      setBusy(false)
    }
  }

  const confirmVoid = async (reason: string) => {
    if (voidId === null) return
    setBusy(true)
    try {
      await onVoid(voidId, reason)
      toast.success('Pengembalian dana dibatalkan.')
      setVoidId(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal membatalkan pengembalian dana.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-lg border border-[#d9e2e5] bg-white p-4" aria-label="Pengembalian dana">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#64748b]">Pengembalian Dana</h3>
          <p className="mt-1 max-w-[60ch] text-[13px] text-[#475569]">
            {refundable > 0.004
              ? out
                ? 'Faktur ini sudah dibayar, jadi nilai retur menjadi uang pelanggan yang harus dikembalikan. Catat saat uangnya keluar dari kas atau bank.'
                : 'Tagihan ini sudah dibayar, jadi nilai retur menjadi uang yang harus diterima kembali dari pemasok. Catat saat uangnya masuk ke kas atau bank.'
              : 'Semua uang untuk retur ini sudah dikembalikan.'}
          </p>
        </div>
        {canRecord && refundable > 0.004 && (
          <Button type="button" size="sm" onClick={openDialog}>
            {out ? 'Catat Uang Keluar' : 'Catat Uang Masuk'}
          </Button>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px] sm:max-w-[420px]">
        <div>
          <dt className="text-[#64748b]">{out ? `Belum dikembalikan ke ${party}` : `Belum diterima dari ${party}`}</dt>
          <dd className="tabular-nums font-semibold text-[#24323a]">{formatCurrency(refundable)}</dd>
        </div>
        <div>
          <dt className="text-[#64748b]">{out ? 'Sudah dikembalikan' : 'Sudah diterima'}</dt>
          <dd className="tabular-nums font-semibold text-[#24323a]">{formatCurrency(refunded)}</dd>
        </div>
      </dl>

      {refunds.length > 0 && (
        <ul className="mt-3 divide-y divide-[#eef2f3] border-t border-[#eef2f3]">
          {refunds.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
              <div className={row.status === 'void' ? 'text-[#94a3b8] line-through' : 'text-[#24323a]'}>
                <span className="tabular-nums font-medium">{formatCurrency(row.amount)}</span>
                <span className="ml-2 text-[#64748b]">
                  {row.refund_date.slice(0, 10)} · {row.cash_bank_account?.account_name ?? 'Kas/Bank'}
                  {row.notes ? ` · ${row.notes}` : ''}
                </span>
              </div>
              {row.status === 'void' ? (
                <span className="text-[12px] text-[#94a3b8]">Dibatalkan{row.void_reason ? `: ${row.void_reason}` : ''}</span>
              ) : (
                canVoid && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setVoidId(row.id)}>
                    Batalkan
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={dialogOpen} onOpenChange={(next) => !next && !busy && setDialogOpen(false)}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100vw-32px)] max-w-[460px] gap-0 p-0">
          <DialogHeader className="border-b border-[#d9e2e5] bg-[#326273] px-4 py-2.5">
            <DialogTitle className="pr-6 text-[14px] font-semibold text-white">{out ? 'Catat Uang Keluar ke Pelanggan' : 'Catat Uang Masuk dari Pemasok'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 p-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="refund-date" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal</Label>
              <Input id="refund-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-9 text-[13px]" />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akun Kas/Bank</Label>
              <SearchableSelect
                cacheKey="coa"
                value={accountId}
                onChange={(value) => setAccountId(value as number)}
                onSearch={(query) => coaApi.search(query, { is_cash_bank: true, is_active: true })}
                placeholder="Pilih akun kas atau bank..."
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="refund-amount" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jumlah (maks. {formatCurrency(refundable)})</Label>
              <AmountInput id="refund-amount" value={amount} onChange={setAmount} decimals={2} blankOnZero={false} className="h-9 w-full rounded-md border border-input px-3 text-right text-[13px]" />
              <FieldError message={amountError} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="refund-notes" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea id="refund-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} className="resize-none text-[13px]" placeholder="Mis. transfer ke rekening pelanggan" />
            </div>
          </div>
          <DialogFooter className="border-t border-[#d9e2e5] px-4 py-3">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={busy}>Batal</Button>
            <Button type="button" onClick={() => void submit()} disabled={busy || accountId === null || !!amountError}>
              {busy ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VoidConfirmDialog
        isOpen={voidId !== null}
        onClose={() => setVoidId(null)}
        onConfirm={(reason) => void confirmVoid(reason)}
        documentNumber="pengembalian dana ini"
        isLoading={busy}
        title="Batalkan Pengembalian Dana"
        description="Catatan uang ini dibatalkan dan jurnalnya dibalik. Jumlahnya kembali menjadi belum dikembalikan."
        warning="Jurnal lama tetap tersimpan sebagai jejak audit."
        reasonLabel="Alasan pembatalan"
        reasonPlaceholder="Masukkan alasan pembatalan..."
        confirmLabel="Batalkan Pengembalian"
        loadingLabel="Membatalkan..."
      />
    </section>
  )
}
