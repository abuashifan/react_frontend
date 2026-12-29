import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { RefreshCw } from 'lucide-react'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { cn, fieldErrorClass, formatCurrency, formatDate, toDateInputValue, todayInputValue } from '@/lib/utils'
import { useBankReconciliation, useBankReconciliationMutations } from '../hooks/useCashBankList'
import { bankReconciliationSchema, type BankReconciliationFormValues } from '../schemas/cashBankSchemas'
import { bankReconciliationApi } from '../services/cashBankApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import type { BankReconciliationLine } from '../types/cashBank.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'

export default function BankReconciliationFormPage() {
  const { id } = useParams()
  // `/cash-bank/bank-reconciliations/create` dan `/cash-bank/bank-reconciliations/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <BankReconciliationFormPageContent key={id ?? 'create'} />
}

function BankReconciliationFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const { data, isLoading } = useBankReconciliation(id ? Number(id) : undefined)
  const reconciliation = data?.data
  const { create, update, refreshLines, markLines } = useBankReconciliationMutations()
  const [selectedLineIds, setSelectedLineIds] = useState<Set<number>>(new Set())
  const [clearedDate, setClearedDate] = useState(todayInputValue())
  const { register, handleSubmit, control, getValues, setValue, watch, reset, setError, formState: { errors, isSubmitting } } = useForm<BankReconciliationFormValues>({ resolver: zodResolver(bankReconciliationSchema), defaultValues: { statement_start_date: todayInputValue(), statement_end_date: todayInputValue(), statement_opening_balance: 0 } })
  const status = (reconciliation?.status ?? 'draft') as DocumentStatus
  // Rekonsiliasi bank selalu berstatus draft di backend (tidak ada finalize/void).
  const isDraft = isCreate || reconciliation?.status === 'draft'
  const isEditable = isDraft

  useEffect(() => {
    if (reconciliation) {
      reset({ cash_bank_account_id: reconciliation.cash_bank_account_id, statement_start_date: toDateInputValue(reconciliation.statement_start_date), statement_end_date: toDateInputValue(reconciliation.statement_end_date), statement_opening_balance: reconciliation.statement_opening_balance, statement_ending_balance: reconciliation.statement_ending_balance, notes: reconciliation.notes ?? '' })
    }
  }, [reconciliation, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<BankReconciliationFormValues>({
    draftKey: `cash-bank.bank-reconciliation.${id ?? 'new'}`,
    control,
    getValues,
    reset,
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<BankReconciliationFormValues>({
    id,
    basePath: '/cash-bank/bank-reconciliations',
    createLabel: 'Rekonsiliasi Baru',
    sequenceQueryKey: ['cash-bank', 'reconciliations', 'adjacent'],
    fetchAdjacent: async (recordId) => (await bankReconciliationApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      if (creating) await create.mutateAsync(values)
      else await update.mutateAsync({ id: Number(id), payload: values })
    },
    onSaved: () => formDraft.clearDraft(),
    successMessage: (creating) => (creating ? 'Rekonsiliasi bank berhasil dibuat.' : 'Rekonsiliasi bank berhasil diperbarui.'),
    onError: (saveError) => {
      // Tandai field penyebab dari backend supaya user tahu isian mana yang salah,
      // bukan hanya toast generik "Gagal menyimpan".
      applyApiValidationErrors(saveError, setError)
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan rekonsiliasi bank.'))
    },
    canSave: isEditable,
  })

  const handleRefresh = async () => {
    try { await refreshLines.mutateAsync(Number(id)); toast.success('Transaksi berhasil dimuat ulang.') }
    catch (refreshError) { toast.error(getApiErrorMessage(refreshError, 'Gagal memuat transaksi.')) }
  }

  const handleMark = async (cleared: boolean) => {
    if (selectedLineIds.size === 0) { toast.error('Pilih minimal satu transaksi.'); return }
    try {
      await markLines.mutateAsync({ id: Number(id), lineIds: Array.from(selectedLineIds), cleared, clearedDate: cleared ? clearedDate : undefined })
      formDraft.clearDraft()
      toast.success(cleared ? 'Ditandai cleared.' : 'Ditandai uncleared.')
      setSelectedLineIds(new Set())
    } catch (markError) { toast.error(getApiErrorMessage(markError, 'Gagal menandai transaksi.')) }
  }

  const toggleLine = (lineId: number) => {
    setSelectedLineIds((prev) => {
      const next = new Set(prev)
      if (next.has(lineId)) next.delete(lineId)
      else next.add(lineId)
      return next
    })
  }

  const clearedLines = reconciliation?.lines.filter((l) => l.is_cleared) ?? []
  const clearedTotal = clearedLines.reduce((sum, l) => sum + (l.direction === 'in' ? l.amount : -l.amount), 0)

  const openingBalance = reconciliation?.statement_opening_balance ?? 0
  const difference = (reconciliation?.statement_ending_balance ?? 0) - openingBalance - clearedTotal

  const actions: DocumentActionButton[] = []
  if (isCreate && can('cash_bank.reconciliations.create')) actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'primary', onClick: saveAndClose, isLoading: isSubmitting })
  if (!isCreate && isDraft && can('cash_bank.reconciliations.edit')) actions.push({ id: 'update', label: 'Simpan & Tutup', variant: 'primary', onClick: saveAndClose, isLoading: isSubmitting || update.isPending })

  if (!isCreate && isLoading) return <FormLayout title="Rekonsiliasi Bank" breadcrumb={[{ label: 'Kas & Bank' }, { label: 'Rekonsiliasi Bank', path: '/cash-bank/bank-reconciliations' }, { label: 'Memuat...' }]}><div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div></FormLayout>

  return (
    <>
      <FormLayout title={isCreate ? 'Buat Rekonsiliasi Bank' : 'Rekonsiliasi Bank'} documentNumber={reconciliation?.number} status={status} readOnly={!isEditable}
        breadcrumb={[{ label: 'Kas & Bank' }, { label: 'Rekonsiliasi Bank', path: '/cash-bank/bank-reconciliations' }, { label: isCreate ? 'Buat' : (reconciliation?.number ?? '') }]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={reconciliation?.number} actions={actions} />
          </>
        }>
        <div className="space-y-4">
          <FormSection title="Header">
            <div className="flex flex-col gap-1"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akun Bank <span className="text-red-500">*</span></Label><SearchableSelect cacheKey="coa" value={watch('cash_bank_account_id') ?? null} onChange={(v) => setValue('cash_bank_account_id', v as number)} onSearch={coaApi.search} placeholder="Pilih akun bank..." disabled={!isEditable} error={errors.cash_bank_account_id?.message} selectedOptions={reconciliation?.cash_bank_account ? [{ value: reconciliation.cash_bank_account.id, label: reconciliation.cash_bank_account.name }] : []} /></div>
            <div className="flex flex-col gap-1"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Mulai <span className="text-red-500">*</span></Label><Input {...register('statement_start_date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.statement_start_date))} /><FieldError message={errors.statement_start_date?.message} /></div>
            <div className="flex flex-col gap-1"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Akhir <span className="text-red-500">*</span></Label><Input {...register('statement_end_date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.statement_end_date))} /><FieldError message={errors.statement_end_date?.message} /></div>
            <div className="flex flex-col gap-1"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Saldo Awal Rekening Koran</Label><Input {...register('statement_opening_balance', { valueAsNumber: true })} type="number" disabled={!isEditable} className={cn('h-9 text-[13px] text-right tabular-nums', fieldErrorClass(errors.statement_opening_balance))} /><FieldError message={errors.statement_opening_balance?.message} /></div>
            <div className="flex flex-col gap-1"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Saldo Akhir Rekening Koran <span className="text-red-500">*</span></Label><Input {...register('statement_ending_balance', { valueAsNumber: true })} type="number" disabled={!isEditable} className={cn('h-9 text-[13px] text-right tabular-nums', fieldErrorClass(errors.statement_ending_balance))} /><FieldError message={errors.statement_ending_balance?.message} /></div>
            <div className="flex flex-col gap-1 md:col-span-2"><Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label><Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} /><FieldError message={errors.notes?.message} /></div>
          </FormSection>

          {!isCreate && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Transaksi ({reconciliation?.lines.length ?? 0})</p>
                {isDraft && (
                  <div className="flex items-center gap-2">
                    <Input type="date" value={clearedDate} onChange={(e) => setClearedDate(e.target.value)} className="h-7 w-36 text-[12px]" />
                    <Button type="button" variant="outline" size="sm" className="h-7 text-[12px]" onClick={() => void handleMark(true)} disabled={markLines.isPending || selectedLineIds.size === 0}>Cleared</Button>
                    <Button type="button" variant="outline" size="sm" className="h-7 text-[12px]" onClick={() => void handleMark(false)} disabled={markLines.isPending || selectedLineIds.size === 0}>Uncleared</Button>
                    <Button type="button" variant="outline" size="sm" className="h-7 text-[12px]" onClick={() => void handleRefresh()} disabled={refreshLines.isPending}><RefreshCw className="mr-1 h-3 w-3" /> Muat Ulang</Button>
                  </div>
                )}
              </div>

              <div className="overflow-auto rounded-lg border border-[#e2e8f0]">
                <table className="w-full text-[12px]">
                  <thead className="bg-[#f8fafc]">
                    <tr>
                      {isDraft && <th className="w-9 px-3 py-2" />}
                      <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Keterangan</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Sumber</th>
                      <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Masuk</th>
                      <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Keluar</th>
                      <th className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Cleared</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tgl Cleared</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {(reconciliation?.lines ?? []).map((line: BankReconciliationLine) => (
                      <tr key={line.id} className={`hover:bg-[#f8fafc] ${line.is_cleared ? 'bg-green-50/30' : ''}`}>
                        {isDraft && <td className="px-3 py-2"><Checkbox checked={selectedLineIds.has(line.id)} onCheckedChange={() => toggleLine(line.id)} /></td>}
                        <td className="px-3 py-2 text-[#334155]">{formatDate(line.transaction_date)}</td>
                        <td className="px-3 py-2 text-[#334155]">{line.description ?? '-'}</td>
                        <td className="px-3 py-2 text-[#64748b]">{line.source_number ?? line.source_type ?? '-'}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-green-700">{line.direction === 'in' ? formatCurrency(line.amount) : '-'}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-red-600">{line.direction === 'out' ? formatCurrency(line.amount) : '-'}</td>
                        <td className="px-3 py-2 text-center">{line.is_cleared ? <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700">✓</span> : <span className="text-[#94a3b8]">—</span>}</td>
                        <td className="px-3 py-2 text-[#64748b]">{line.cleared_date ? formatDate(line.cleared_date) : '-'}</td>
                      </tr>
                    ))}
                    {(reconciliation?.lines.length ?? 0) === 0 && (
                      <tr><td colSpan={isDraft ? 8 : 7} className="py-8 text-center text-[#94a3b8]">Belum ada transaksi. Klik "Muat Ulang" untuk memuat transaksi.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex justify-end">
                <div className="min-w-64 space-y-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="flex justify-between text-[12px]"><span className="text-[#64748b]">Saldo Akhir Rekening Koran</span><span className="tabular-nums font-medium">{formatCurrency(reconciliation?.statement_ending_balance ?? 0)}</span></div>
                  <div className="flex justify-between text-[12px]"><span className="text-[#64748b]">Saldo Awal Rekening Koran</span><span className="tabular-nums font-medium">{formatCurrency(openingBalance)}</span></div>
                  <div className="flex justify-between text-[12px]"><span className="text-[#64748b]">Total Transaksi Cleared</span><span className="tabular-nums font-medium">{formatCurrency(clearedTotal)}</span></div>
                  <div className="flex justify-between border-t border-[#e2e8f0] pt-1 text-[12px]"><span className="font-semibold text-[#334155]">Selisih</span><span className={`tabular-nums font-semibold ${Math.abs(difference) < 0.01 ? 'text-green-700' : 'text-red-600'}`}>{formatCurrency(difference)}</span></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </FormLayout>
    </>
  )
}
