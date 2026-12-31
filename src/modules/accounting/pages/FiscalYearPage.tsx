import { useState } from 'react'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { cn, fieldErrorClass, formatCurrency, formatDate } from '@/lib/utils'
import { useRecordTab } from '@/hooks/useRecordTab'
import { getApiErrorMessage, getApiValidationErrors } from '@/lib/apiError'
import { useFiscalYearStatus, useFiscalYearMutations } from '../hooks/useFiscalYear'
import type { FiscalYear, FiscalYearClosingPreview } from '../types/fiscalYear.types'

const BREADCRUMB = [{ label: 'Akuntansi' }, { label: 'Tahun Buku' }]

/** Alasan server menolak penutupan, per kunci error. */
const BLOCKER_TEXT: Record<string, string> = {
  retained_earnings: 'Akun Laba Ditahan belum dipetakan. Atur di Pengaturan > Pemetaan Akun.',
  trial_balance: 'Neraca saldo tahun ini tidak seimbang. Periksa jurnalnya lebih dulu.',
  fiscal_year: 'Tahun buku ini tidak sedang terbuka.',
  closing: 'Tahun buku ini sudah pernah ditutup.',
}

function Info({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">{label}</span>
      <span className={cn('text-[13px] text-[#334155]', className)}>{children}</span>
    </div>
  )
}

const profitWord = (amount: number) => (amount < 0 ? 'Rugi' : 'Laba')

const periodText = (fy: FiscalYear) => `${formatDate(fy.start_date)} – ${formatDate(fy.end_date)}`

export default function FiscalYearPage() {
  const { toast } = useToast()
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const { data, isLoading } = useFiscalYearStatus()
  const { preview, close, reopen } = useFiscalYearMutations()

  const [closingNotes, setClosingNotes] = useState('')
  const [closingPreview, setClosingPreview] = useState<FiscalYearClosingPreview['preview'] | null>(null)
  const [blockers, setBlockers] = useState<string[]>([])
  const [reopenReason, setReopenReason] = useState('')
  const [reopenError, setReopenError] = useState<string | undefined>()

  const fy = data?.data?.active_fiscal_year
  const lastClosed = data?.data?.last_closed_fiscal_year
  const isRunning = fy ? new Date() <= new Date(`${fy.end_date}T23:59:59`) : false

  const showCloseError = (error: unknown) => {
    const messages = getApiValidationErrors(error)
    setBlockers(Object.entries(messages).map(([key, message]) => BLOCKER_TEXT[key] ?? message))
    toast.error(getApiErrorMessage(error, 'Tahun buku belum bisa ditutup.'))
  }

  const handlePreview = async () => {
    if (!fy) return
    setBlockers([])
    try {
      const res = await preview.mutateAsync(fy.id)
      setClosingPreview(res.data.preview)
    } catch (error) {
      showCloseError(error)
    }
  }

  const handleClose = async () => {
    if (!fy) return
    try {
      await close.mutateAsync({ id: fy.id, payload: { closing_notes: closingNotes.trim() || undefined } })
      toast.success(`Tahun buku ${fy.year} berhasil ditutup.`)
      setClosingNotes('')
    } catch (error) {
      showCloseError(error)
    }
    setClosingPreview(null)
  }

  const handleReopen = async () => {
    if (!lastClosed) return
    if (!reopenReason.trim()) {
      setReopenError('Alasan wajib diisi.')
      return
    }
    setReopenError(undefined)
    try {
      await reopen.mutateAsync({ id: lastClosed.id, payload: { reopen_reason: reopenReason } })
      toast.success(`Tahun buku ${lastClosed.year} dibuka kembali.`)
      setReopenReason('')
    } catch (error) {
      setReopenError(getApiValidationErrors(error).reopen_reason)
      toast.error(getApiErrorMessage(error, 'Gagal membuka kembali tahun buku.'))
    }
  }

  if (isLoading) {
    return (
      <FormLayout title="Tahun Buku" breadcrumb={BREADCRUMB}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <FormLayout title="Tahun Buku" breadcrumb={BREADCRUMB}>
      <div className="space-y-3">
        <FormSection title="Tahun Buku Aktif">
          <Info label="Tahun" className="text-[15px] font-semibold tabular-nums">{fy?.year ?? '-'}</Info>
          <Info label="Periode" className="tabular-nums">{fy ? periodText(fy) : '-'}</Info>
          <Info label="Status" className={cn('font-semibold', fy?.status === 'closed' ? 'text-red-600' : 'text-green-600')}>
            {fy?.status === 'closed' ? 'Ditutup' : 'Terbuka'}
          </Info>
          {data?.data?.closing_required && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-800 md:col-span-2">
              Tahun buku {fy?.year} sudah berakhir tetapi belum ditutup. Transaksi bertanggal setelahnya ditolak sampai tahun ini ditutup.
            </div>
          )}
        </FormSection>

        {fy && fy.status !== 'closed' && can('accounting.fiscal_year.approve') && (
          <FormSection title={`Tutup Tahun Buku ${fy.year}`}>
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label htmlFor="closing-notes" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Input id="closing-notes" value={closingNotes} onChange={(e) => setClosingNotes(e.target.value)} placeholder="Catatan penutupan (boleh kosong)..." className="h-9 text-[13px]" />
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-800 md:col-span-2">
              Laba atau rugi tahun {fy.year} dipindahkan ke akun Laba Ditahan lewat jurnal penutup, lalu akun pendapatan dan beban mulai dari nol di tahun berikutnya. Laporan tahun {fy.year} tidak berubah.
              Setelah ditutup, transaksi tahun {fy.year} tidak bisa ditambah atau diubah, dan tahun berikutnya mulai bisa dipakai.
              {isRunning && ` Tahun ini belum berakhir (sampai ${formatDate(fy.end_date)}), sebaiknya tunggu sampai semua transaksi masuk.`}
            </div>
            {blockers.length > 0 && (
              <ul className="list-disc rounded-lg border border-red-200 bg-red-50 p-3 pl-7 text-[12px] text-red-700 md:col-span-2">
                {blockers.map((text) => <li key={text}>{text}</li>)}
              </ul>
            )}
            <div className="md:col-span-2">
              <Button type="button" onClick={() => void handlePreview()} disabled={preview.isPending || close.isPending} className="h-9 bg-red-600 px-4 text-[13px] hover:bg-red-700">
                {preview.isPending ? 'Memeriksa...' : `Tutup Tahun Buku ${fy.year}`}
              </Button>
            </div>
          </FormSection>
        )}

        {lastClosed && (
          <FormSection title="Tahun Buku Terakhir Ditutup">
            <Info label="Tahun" className="text-[15px] font-semibold tabular-nums">{lastClosed.year}</Info>
            <Info label="Periode" className="tabular-nums">{periodText(lastClosed)}</Info>
            <Info label="Ditutup Pada" className="tabular-nums">{lastClosed.closed_at ? formatDate(lastClosed.closed_at) : '-'}</Info>
            {lastClosed.closing && (
              <Info label={`${profitWord(lastClosed.closing.amount)} Masuk Laba Ditahan`} className="tabular-nums">
                {formatCurrency(Math.abs(lastClosed.closing.amount))}
                {lastClosed.closing.journal_entry_id && can('accounting.journals.view') && (
                  <button
                    type="button"
                    className="ml-2 text-[#5c9ead] hover:underline"
                    onClick={() => openRecordTab({ label: lastClosed.closing?.journal_number ?? 'Jurnal Penutup', path: `/accounting/journals/${lastClosed.closing?.journal_entry_id}` })}
                  >
                    Lihat jurnal {lastClosed.closing.journal_number}
                  </button>
                )}
              </Info>
            )}
            {can('accounting.fiscal_year.reopen') && (
              <>
                <p className="text-[12px] text-[#64748b] md:col-span-2">
                  Bila dibuka kembali, jurnal penutupnya dibatalkan. Tutup lagi setelah selesai supaya labanya dihitung ulang.
                </p>
                <div className="flex flex-col gap-1 md:col-span-2">
                  <Label htmlFor="reopen-reason" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Alasan Dibuka Kembali <span className="text-red-500">*</span></Label>
                  <Input id="reopen-reason" value={reopenReason} onChange={(e) => { setReopenReason(e.target.value); setReopenError(undefined) }} placeholder={`Alasan membuka kembali tahun ${lastClosed.year}...`} className={cn('h-9 text-[13px]', fieldErrorClass(reopenError))} />
                  <FieldError message={reopenError} />
                </div>
                <div className="md:col-span-2">
                  <Button type="button" onClick={() => void handleReopen()} disabled={reopen.isPending} className="h-9 bg-[#5c9ead] px-4 text-[13px] hover:bg-[#4a8a9c]">
                    Buka Kembali Tahun {lastClosed.year}
                  </Button>
                </div>
              </>
            )}
          </FormSection>
        )}
      </div>

      <ConfirmDialog
        isOpen={closingPreview !== null}
        onClose={() => setClosingPreview(null)}
        onConfirm={() => void handleClose()}
        title={`Tutup tahun buku ${fy?.year ?? ''}?`}
        description={closingPreview && (
          <span className="tabular-nums">
            {profitWord(closingPreview.net_profit_loss)} bersih tahun ini {formatCurrency(Math.abs(closingPreview.net_profit_loss))} dari {closingPreview.journal_count} jurnal.
            {closingPreview.prior_years_profit_loss !== 0 && ` ${profitWord(closingPreview.prior_years_profit_loss)} tahun sebelumnya yang belum dipindahkan ${formatCurrency(Math.abs(closingPreview.prior_years_profit_loss))}.`}
            {closingPreview.transferred_amount !== 0 && ` ${profitWord(closingPreview.transferred_amount)} ${formatCurrency(Math.abs(closingPreview.transferred_amount))} akan dipindahkan ke akun ${[closingPreview.retained_earnings_account.account_code, closingPreview.retained_earnings_account.account_name].filter(Boolean).join(' ')}.`}
            {' '}Transaksi tahun ini tidak bisa diubah lagi setelah ditutup.
            {Object.values(closingPreview.warnings ?? {}).flat().map((text) => <span key={text} className="mt-2 block font-medium text-amber-700">{text}</span>)}
          </span>
        )}
        confirmLabel="Ya, Tutup Tahun"
        variant="destructive"
        isLoading={close.isPending}
      />
    </FormLayout>
  )
}
