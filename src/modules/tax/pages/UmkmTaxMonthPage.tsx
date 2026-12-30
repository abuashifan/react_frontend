import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency, formatDate } from '@/lib/utils'
import { TurnoverBreakdownList } from '../components/TurnoverBreakdownList'
import { UmkmCalculationSteps } from '../components/UmkmCalculationSteps'
import { UmkmAdjustmentDialog, UmkmPaymentDialog } from '../components/UmkmMonthDialogs'
import { UmkmProblemState } from '../components/UmkmProblemState'
import { UmkmStatusBadge } from '../components/UmkmStatusBadge'
import { usePostUmkmMonth, useRecalculateUmkmMonth, useUmkmMonth, useVoidUmkmMonth, useVoidUmkmPayment } from '../hooks/useUmkmTax'
import { formatPeriod } from '../lib/taxFormat'
import type { UmkmMonth, UmkmPayment } from '../types/umkmTax.types'

type OpenDialog = 'adjust' | 'post' | 'recalculate' | 'void' | 'pay' | UmkmPayment | null

/** Satu bulan PPh final UMKM: asal angka, transaksi yang dihitung, posting, dan setorannya. */
export default function UmkmTaxMonthPage() {
  const { period = '' } = useParams()
  const { data, isLoading, isError } = useUmkmMonth(period)
  const month = data?.data

  return (
    <WorkspaceLayout title={`PPh Final UMKM ${formatPeriod(period)}`} breadcrumb={[{ label: 'Pajak' }, { label: 'PPh Final UMKM' }, { label: formatPeriod(period) }]}>
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat PPh final bulan ini. Muat ulang halaman.</div>}
      {month && (month.problem ? <UmkmProblemState problem={month.problem} /> : <UmkmMonthContent month={month} />)}
    </WorkspaceLayout>
  )
}

function UmkmMonthContent({ month }: { month: UmkmMonth }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const { openRecordTab } = useRecordTab()
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const post = usePostUmkmMonth(month.period)
  const recalculate = useRecalculateUmkmMonth(month.period)
  const voidPosting = useVoidUmkmMonth(month.period)
  const voidPayment = useVoidUmkmPayment()

  const canApprove = can('tax.umkm.approve')
  const posted = month.posted_due !== null
  const monthName = formatPeriod(month.period)
  const payment = typeof dialog === 'object' ? dialog : null

  const run = async (action: Promise<unknown>, success: string) => {
    try {
      await action
      toast.success(success)
      setDialog(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan. Coba lagi.'))
    }
  }
  const openJournal = (id: number) => openRecordTab({ label: 'Jurnal PPh Final', path: `/accounting/journals/${id}` })

  return (
    <div className="space-y-4">
      <FormSection columns={1}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <p className="text-[12px] text-[#64748b]">{posted ? 'PPh final yang sudah diposting' : 'Perkiraan PPh final yang harus disetor'}</p>
            <p className="text-[24px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(month.posted_due ?? month.due)}</p>
            <UmkmStatusBadge month={month} />
            <StatusText month={month} />
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {canApprove && month.status === 'ready' && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog('post')}>Posting PPh</Button>}
            {canApprove && month.remaining > 0 && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog('pay')}>Catat Setoran</Button>}
            {can('tax.umkm.edit') && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog('adjust')}>Isian Tambahan</Button>}
            {month.journal_entry_id !== null && can('accounting.journals.view') && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => openJournal(month.journal_entry_id!)}>Lihat Jurnal</Button>}
            {canApprove && posted && month.payments.length === 0 && <Button type="button" variant="outline" className="h-9 text-[13px] text-red-600" onClick={() => setDialog('void')}>Batalkan Posting</Button>}
          </div>
        </div>
        {month.difference !== 0 && (
          <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Ada transaksi atau isian yang berubah setelah diposting. Hitungan terbaru {formatCurrency(month.due)}, {month.difference > 0 ? 'lebih besar' : 'lebih kecil'} {formatCurrency(Math.abs(month.difference))} dari yang diposting.
            </span>
            {canApprove && <Button type="button" className="h-9 shrink-0 text-[13px]" onClick={() => setDialog('recalculate')}>Hitung Ulang</Button>}
          </div>
        )}
        {month.notes.map((note) => (
          <p key={note.key} className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">{note.text}</p>
        ))}
      </FormSection>

      <FormSection title="Dari Mana Angka Ini?" columns={1}>
        <UmkmCalculationSteps month={month} />
        {month.note && <p className="text-[12px] text-[#64748b]">Catatan: {month.note}</p>}
      </FormSection>

      <FormSection title="Pendapatan yang Dihitung dan yang Tidak" columns={1}>
        <TurnoverBreakdownList month={month} />
      </FormSection>

      {posted && (
        <FormSection title="Setoran" columns={1}>
          {month.payments.length === 0 ? <p className="text-[13px] text-[#64748b]">Belum ada setoran yang dicatat.</p> : (
            <ul className="divide-y divide-[#f1f5f9] text-[13px]">
              {month.payments.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <span className="text-[#24323a]">
                    <span className="tabular-nums">{formatDate(item.payment_date)}</span> dari {item.cash_bank_account_name ?? '-'}
                    <span className="block text-[12px] tabular-nums text-[#64748b]">
                      {[item.ntpn ? `NTPN ${item.ntpn}` : 'NTPN belum diisi', item.billing_code && `Kode billing ${item.billing_code}`, item.note].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-medium tabular-nums text-[#24323a]">{formatCurrency(item.amount)}</span>
                    {canApprove && <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setDialog(item)}>Batalkan</Button>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[12px] text-[#64748b]">Setoran yang sudah mendapat NTPN dianggap sudah dilaporkan untuk bulan itu (PMK 164/2023 Pasal 7).</p>
        </FormSection>
      )}

      {dialog === 'adjust' && <UmkmAdjustmentDialog month={month} onClose={() => setDialog(null)} />}
      {dialog === 'pay' && <UmkmPaymentDialog month={month} onClose={() => setDialog(null)} />}
      <ConfirmDialog
        isOpen={dialog === 'post'}
        onClose={() => setDialog(null)}
        onConfirm={() => void run(post.mutateAsync(), `PPh final ${monthName} diposting.`)}
        title={`Posting PPh final ${monthName}?`}
        description={`Finlite mencatat beban dan utang pajak ${formatCurrency(month.due)} di hari terakhir bulan ini. Uang belum keluar sampai setorannya dicatat.`}
        confirmLabel="Posting"
        isLoading={post.isPending}
      />
      <ConfirmDialog
        isOpen={dialog === 'recalculate'}
        onClose={() => setDialog(null)}
        onConfirm={() => void run(recalculate.mutateAsync(), `PPh final ${monthName} dihitung ulang.`)}
        title={`Hitung ulang ${monthName}?`}
        description={`Jurnal lama dibatalkan dan diganti dengan ${formatCurrency(month.due)}. Setoran yang sudah dicatat tidak berubah. Bila bulan ini sudah dilaporkan, laporannya mungkin perlu dibetulkan juga.`}
        confirmLabel="Hitung Ulang"
        isLoading={recalculate.isPending}
      />
      <VoidConfirmDialog
        isOpen={dialog === 'void'}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => void run(voidPosting.mutateAsync(reason), `Posting ${monthName} dibatalkan.`)}
        documentNumber={`posting PPh final ${monthName}`}
        title="Batalkan Posting"
        warning="Jurnalnya dibatalkan. Bulan ini bisa diposting lagi nanti."
        reasonLabel="Alasan"
        reasonPlaceholder="Tulis alasannya..."
        confirmLabel="Batalkan Posting"
        loadingLabel="Membatalkan..."
        isLoading={voidPosting.isPending}
      />
      <VoidConfirmDialog
        isOpen={payment !== null}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => payment && void run(voidPayment.mutateAsync({ id: payment.id, reason }), 'Catatan setoran dibatalkan.')}
        documentNumber={`catatan setoran ${formatCurrency(payment?.amount)}`}
        title="Batalkan Setoran"
        warning="Hanya catatan di Finlite yang dibatalkan. Uang yang sudah disetor ke negara tidak ikut kembali."
        reasonLabel="Alasan"
        reasonPlaceholder="Tulis alasannya..."
        confirmLabel="Batalkan Setoran"
        loadingLabel="Membatalkan..."
        isLoading={voidPayment.isPending}
      />
    </div>
  )
}

function StatusText({ month }: { month: UmkmMonth }) {
  const text = (() => {
    switch (month.status) {
      case 'future': return 'Bulan ini belum mulai.'
      case 'running': return 'Bulan ini belum selesai, jadi angkanya masih bisa berubah. Posting setelah bulan berganti.'
      case 'nil': return month.turnover > 0
        ? 'Tidak ada yang perlu disetor. Omzet bulan ini tetap ikut dihitung untuk batas setahun dan laporan tahunan.'
        : 'Tidak ada omzet di bulan ini.'
      case 'paid': return month.overpaid > 0 ? `Setoran lebih ${formatCurrency(month.overpaid)} dari yang diposting. Tanyakan ke konsultan pajak cara memakainya.` : 'Sudah disetor semua.'
      default: return `Setor paling lambat ${formatDate(month.due_date, 'long')}.${month.paid > 0 ? ` Sudah disetor ${formatCurrency(month.paid)}, sisa ${formatCurrency(month.remaining)}.` : ''}`
    }
  })()
  return <p className="text-[12px] text-[#64748b]">{text}</p>
}
