import { useState } from 'react'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { FormSection } from '@/components/shared/form/FormSection'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, formatCurrency } from '@/lib/utils'
import {
  useDeleteCorporateEntry, usePayCorporateYear, usePostCorporateYear, useRecalculateCorporateYear, useVoidCorporatePayment, useVoidCorporateYear,
} from '../hooks/useCorporateTax'
import { CORPORATE_STATUS, statusText } from '../lib/corporateTax'
import { corporateTaxApi } from '../services/corporateTaxApi'
import type { CorporateYear, FiscalCorrection, TaxCredit } from '../types/corporateTax.types'
import type { TaxPayment } from '../types/umkmTax.types'
import { CorporateCalculationSteps } from './CorporateCalculationSteps'
import { CorporateEntryDialog, CorporateSettingsDialog, FiscalLossesDialog } from './CorporateDialogs'
import { TaxPaymentDialog } from './TaxPaymentDialog'
import { TaxPaymentList, VoidTaxPaymentDialog } from './TaxPaymentList'
import { TaxCheckList } from './TaxSteps'

type Entry = { kind: 'correction' | 'credit'; entry?: FiscalCorrection | TaxCredit }
type OpenDialog = 'settings' | 'losses' | 'post' | 'recalculate' | 'void' | 'pay' | null

/** Hitungan setahun: hasil, langkahnya, koreksi, rugi tahun lalu, kredit pajak, posting, dan setoran PPh 29. */
export function CorporateSummaryTab({ data }: { data: CorporateYear }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const { openRecordTab } = useRecordTab()
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [entry, setEntry] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<FiscalCorrection | TaxCredit | null>(null)
  const [voiding, setVoiding] = useState<TaxPayment | null>(null)
  const [downloading, setDownloading] = useState(false)
  const post = usePostCorporateYear(data.year)
  const recalculate = useRecalculateCorporateYear(data.year)
  const voidPosting = useVoidCorporateYear(data.year)
  const pay = usePayCorporateYear(data.year)
  const voidPayment = useVoidCorporatePayment()
  const deleteEntry = useDeleteCorporateEntry(data.year)

  const canEdit = can('tax.corporate.edit')
  const canApprove = can('tax.corporate.approve')
  const posted = data.posted_payable !== null
  const payable = data.posted_payable ?? data.payable
  const changed = data.difference !== 0 || data.tax_difference !== 0
  const status = CORPORATE_STATUS[data.status]

  const run = async (action: Promise<unknown>, success: string) => {
    try {
      await action
      toast.success(success)
      setDialog(null)
      setDeleting(null)
      setVoiding(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan. Coba lagi.'))
    }
  }
  const download = async () => {
    setDownloading(true)
    try {
      await corporateTaxApi.downloadWorksheet(data.year)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal mengunduh kertas kerja.'))
    } finally {
      setDownloading(false)
    }
  }
  const rowActions = (kind: Entry['kind'], row: FiscalCorrection | TaxCredit) => canEdit && row.origin === 'manual' && (
    <span className="flex gap-2">
      <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" aria-label={`Ubah ${row.description}`} onClick={() => setEntry({ kind, entry: row })}>Ubah</Button>
      <Button type="button" variant="outline" size="sm" className="h-8 text-[12px] text-red-600" aria-label={`Hapus ${row.description}`} onClick={() => setDeleting(row)}>Hapus</Button>
    </span>
  )

  return (
    <div className="space-y-4">
      <FormSection columns={1}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <p className="text-[12px] text-[#64748b]">{payable < 0 ? (posted ? 'Lebih bayar yang sudah diposting' : 'Perkiraan lebih bayar') : (posted ? 'Kekurangan yang sudah diposting (PPh 29)' : 'Perkiraan kekurangan yang harus disetor (PPh 29)')}</p>
            <p className="text-[24px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(Math.abs(payable))}</p>
            <p className="text-[13px] tabular-nums text-[#475569]">Dari PPh Badan setahun {formatCurrency(data.posted_tax ?? data.tariff.tax)}</p>
            <span className={cn('inline-block rounded px-2 py-0.5 text-[11px] font-medium', status.className)}>{status.label}</span>
            <p className="text-[12px] text-[#64748b]">{statusText(data)}</p>
          </div>
          <div className="flex flex-wrap gap-2 lg:max-w-[380px] lg:justify-end">
            {canApprove && data.status === 'ready' && data.has_records && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog('post')}>Posting PPh Badan</Button>}
            {canApprove && data.remaining > 0 && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog('pay')}>Catat Setoran</Button>}
            {canEdit && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog('settings')}>Isian Tambahan</Button>}
            <Button type="button" variant="outline" className="h-9 text-[13px]" disabled={downloading} onClick={() => void download()}>{downloading ? 'Menyiapkan...' : 'Unduh Kertas Kerja'}</Button>
            {data.journal_entry_id !== null && can('accounting.journals.view') && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => openRecordTab({ label: 'Jurnal PPh Badan', path: `/accounting/journals/${data.journal_entry_id}` })}>Lihat Jurnal</Button>}
            {canApprove && posted && data.payments.length === 0 && <Button type="button" variant="outline" className="h-9 text-[13px] text-red-600" onClick={() => setDialog('void')}>Batalkan Posting</Button>}
          </div>
        </div>
        {changed && (
          <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Ada transaksi atau isian yang berubah setelah diposting. Hitungan terbaru: PPh setahun {formatCurrency(data.tariff.tax)}, {data.payable < 0 ? 'lebih bayar' : 'kurang bayar'} {formatCurrency(Math.abs(data.payable))}.
            </span>
            {canApprove && <Button type="button" className="h-9 shrink-0 text-[13px]" onClick={() => setDialog('recalculate')}>Hitung Ulang</Button>}
          </div>
        )}
      </FormSection>

      <FormSection title="Yang Perlu Dicek" columns={1}><TaxCheckList checks={data.checks} /></FormSection>

      <FormSection title="Dari Mana Angka Ini?" columns={1}>
        <p className="text-[12px] text-[#64748b]">Angka ini perkiraan dari catatan di Finlite. Minta konsultan pajak memeriksanya sebelum SPT Tahunan dilaporkan.</p>
        <CorporateCalculationSteps data={data} />
        {data.settings.note && <p className="text-[12px] text-[#64748b]">Catatan: {data.settings.note}</p>}
      </FormSection>

      <FormSection title="Koreksi Fiskal" columns={1}>
        <p className="text-[12px] text-[#64748b]">Bedanya laba di pembukuan dan laba menurut pajak. Kodenya sama dengan kode di SPT Tahunan.</p>
        {data.corrections.length === 0 ? <p className="text-[13px] text-[#64748b]">Belum ada koreksi.</p> : (
          <ul className="divide-y divide-[#f1f5f9] text-[13px]">
            {data.corrections.map((row) => (
              <li key={`${row.origin}-${row.id ?? row.code}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                <span className="min-w-0 flex-1 basis-[260px] text-[#24323a]">
                  {row.description}
                  <span className="block text-[12px] text-[#64748b]">{row.code} {row.label}. {row.source}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-medium tabular-nums text-[#24323a]">{row.amount > 0 ? '+' : ''}{formatCurrency(row.amount)}</span>
                  {rowActions('correction', row)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {canEdit && <div className="flex justify-end"><Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setEntry({ kind: 'correction' })}>Tambah Koreksi</Button></div>}
      </FormSection>

      <FormSection title="Rugi Tahun Lalu" columns={1}>
        <p className="text-[12px] text-[#64748b]">Rugi menurut pajak boleh mengurangi laba sampai 5 tahun berikutnya.</p>
        {data.losses.length === 0 ? <p className="text-[13px] text-[#64748b]">Tidak ada rugi yang tercatat.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
                  <th className="py-2 pr-3 font-semibold">Tahun</th>
                  <th className="py-2 pr-4 text-right font-semibold">Rugi</th>
                  <th className="py-2 pr-4 text-right font-semibold">Sudah Dipakai</th>
                  <th className="py-2 pr-4 text-right font-semibold">Dipakai {data.year}</th>
                  <th className="py-2 pr-4 text-right font-semibold">Sisa</th>
                  <th className="py-2 font-semibold">Berlaku Sampai</th>
                </tr>
              </thead>
              <tbody>
                {data.losses.map((loss) => (
                  <tr key={loss.year} className={cn('border-b border-[#f1f5f9] tabular-nums text-[#24323a]', loss.last_year < data.year && 'text-[#94a3b8]')}>
                    <td className="py-2 pr-3">{loss.year}</td>
                    <td className="py-2 pr-4 text-right">{formatCurrency(loss.amount)}</td>
                    <td className="py-2 pr-4 text-right">{formatCurrency(loss.used_before)}</td>
                    <td className="py-2 pr-4 text-right">{formatCurrency(loss.used)}</td>
                    <td className="py-2 pr-4 text-right">{formatCurrency(loss.available - loss.used)}</td>
                    <td className="py-2">{loss.last_year}{loss.last_year < data.year && ' (sudah lewat)'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canEdit && <div className="flex justify-end"><Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog('losses')}>Isi Rugi Tahun Lalu</Button></div>}
      </FormSection>

      <FormSection title="Pajak yang Sudah Dibayar" columns={1}>
        <p className="text-[12px] text-[#64748b]">Pajak yang sudah dipotong pihak lain dan angsuran PPh 25 mengurangi pajak setahun.</p>
        <ul className="divide-y divide-[#f1f5f9] text-[13px]">
          {data.credits.map((row) => (
            <li key={`${row.origin}-${row.id ?? row.code}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
              <span className="min-w-0 flex-1 basis-[260px] text-[#24323a]">
                {row.description}
                <span className="block text-[12px] text-[#64748b]">
                  {[row.code.toUpperCase().replace('PPH_', 'PPh '), row.account_name, row.proof_number && `Bukti ${row.proof_number}`, row.missing_proofs > 0 && `${row.missing_proofs} belum ada nomor bukti potongnya`].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-medium tabular-nums text-[#24323a]">{formatCurrency(row.amount)}</span>
                {rowActions('credit', row)}
              </span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-2 text-[#24323a]"><span>Angsuran PPh 25 yang dicatat di Finlite</span><span className="font-medium tabular-nums">{formatCurrency(data.installments_paid)}</span></li>
          <li className="flex justify-between gap-4 py-2 font-semibold text-[#24323a]"><span>Jumlah</span><span className="tabular-nums">{formatCurrency(data.credit_total)}</span></li>
        </ul>
        {canEdit && <div className="flex justify-end"><Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setEntry({ kind: 'credit' })}>Tambah Kredit Pajak</Button></div>}
      </FormSection>

      {data.payments.length > 0 && (
        <FormSection title="Setoran PPh 29" columns={1}>
          <TaxPaymentList payments={data.payments} onVoid={canApprove ? setVoiding : undefined} />
        </FormSection>
      )}

      {dialog === 'settings' && <CorporateSettingsDialog data={data} onClose={() => setDialog(null)} />}
      {dialog === 'losses' && <FiscalLossesDialog data={data} onClose={() => setDialog(null)} />}
      {dialog === 'pay' && <TaxPaymentDialog title={`Catat Setoran PPh 29 Tahun ${data.year}`} period={`${data.year}-12`} remaining={data.remaining} onPay={pay.mutateAsync} onClose={() => setDialog(null)} />}
      {entry && <CorporateEntryDialog data={data} kind={entry.kind} entry={entry.entry} onClose={() => setEntry(null)} />}
      <ConfirmDialog
        isOpen={dialog === 'post'}
        onClose={() => setDialog(null)}
        onConfirm={() => void run(post.mutateAsync(), `PPh Badan ${data.year} diposting.`)}
        title={`Posting PPh Badan ${data.year}?`}
        description={`Finlite mencatat beban pajak ${formatCurrency(data.tariff.tax)} per 31 Desember ${data.year}, dikurangi pajak yang sudah dibayar. ${data.payable > 0 ? `Sisanya ${formatCurrency(data.payable)} menjadi utang PPh 29. ` : ''}Uang belum keluar sampai setorannya dicatat.`}
        confirmLabel="Posting"
        isLoading={post.isPending}
      />
      <ConfirmDialog
        isOpen={dialog === 'recalculate'}
        onClose={() => setDialog(null)}
        onConfirm={() => void run(recalculate.mutateAsync(), `PPh Badan ${data.year} dihitung ulang.`)}
        title={`Hitung ulang PPh Badan ${data.year}?`}
        description="Jurnal lama dibatalkan dan diganti dengan hitungan terbaru. Setoran yang sudah dicatat tidak berubah. Bila SPT Tahunan sudah dilaporkan, mungkin perlu SPT pembetulan."
        confirmLabel="Hitung Ulang"
        isLoading={recalculate.isPending}
      />
      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting?.id && void run(deleteEntry.mutateAsync(deleting.id), 'Isian dihapus.')}
        title="Hapus isian ini?"
        description={deleting && `${deleting.description}, ${formatCurrency(Math.abs(deleting.amount))}.`}
        confirmLabel="Hapus"
        variant="destructive"
        isLoading={deleteEntry.isPending}
      />
      <VoidConfirmDialog
        isOpen={dialog === 'void'}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => void run(voidPosting.mutateAsync(reason), `Posting PPh Badan ${data.year} dibatalkan.`)}
        documentNumber={`posting PPh Badan ${data.year}`}
        title="Batalkan Posting"
        warning="Jurnalnya dibatalkan. Tahun ini bisa diposting lagi nanti."
        reasonLabel="Alasan"
        reasonPlaceholder="Tulis alasannya..."
        confirmLabel="Batalkan Posting"
        loadingLabel="Membatalkan..."
        isLoading={voidPosting.isPending}
      />
      <VoidTaxPaymentDialog payment={voiding} onClose={() => setVoiding(null)} onConfirm={(id, reason) => void run(voidPayment.mutateAsync({ id, reason }), 'Catatan setoran dibatalkan.')} isLoading={voidPayment.isPending} />
    </div>
  )
}
