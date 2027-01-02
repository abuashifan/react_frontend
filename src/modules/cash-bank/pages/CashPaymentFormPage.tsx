import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormField } from '@/components/shared/form/FormField'
import type { Coa } from '@/modules/master-data/types/coa.types'
import { AccountPickerDialog } from '@/modules/master-data/components/AccountPickerDialog'
import { Search } from 'lucide-react'
import { LineItemsTable, type LineItemColumn, FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { useDuplicateReferenceConfirm } from '@/components/shared/document/useDuplicateReferenceConfirm'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { useCashPayment, useCashPaymentMutations } from '../hooks/useCashBankList'
import { cashPaymentSchema, type CashPaymentFormValues } from '../schemas/cashBankSchemas'
import { cashPaymentApi } from '../services/cashBankApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { cn, fieldErrorClass, formatCurrency, toDateInputValue, todayInputValue } from '@/lib/utils'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { usePartyColumns } from '@/modules/accounting/hooks/usePartyColumns'
import { partyOf, partyPayload } from '@/modules/accounting/lib/partyLine'
import type { PartyLine } from '@/modules/accounting/types/controlAccount.types'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { cashPaymentPrint } from '../print/cashBankPrint'
import { MadeWithholdingDialog, WithholdingCell } from '@/modules/tax/components/WithholdingDialog'
import { useWithholdingOptions } from '@/modules/tax/hooks/useWithholding'
import { madeWithholding } from '@/modules/tax/lib/withholding'
import type { WithholdingLine } from '@/modules/tax/types/withholding.types'

interface EditableLine extends WithholdingLine, PartyLine { account_id: number | null; account?: { id: number; code: string; name: string } | null; amount: number; description: string }
const DEFAULT_LINE: EditableLine = { account_id: null, account: null, amount: 0, description: '' }

export default function CashPaymentFormPage() {
  const { id } = useParams()
  // `/cash-bank/cash-payments/create` dan `/cash-bank/cash-payments/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <CashPaymentFormPageContent key={id ?? 'create'} />
}

function CashPaymentFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)
  const { data, isLoading } = useCashPayment(id ? Number(id) : undefined)
  const payment = data?.data
  const { create, update, remove, post, void: voidPayment } = useCashPaymentMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()
  const { register, handleSubmit, control, getValues, setValue, watch, reset, setError, formState: { errors, isSubmitting } } = useForm<CashPaymentFormValues>({ resolver: zodResolver(cashPaymentSchema), defaultValues: { payment_date: todayInputValue() } })
  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const [pickerRow, setPickerRow] = useState<number | null>(null)
  const [withholdingRow, setWithholdingRow] = useState<number | null>(null)
  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang
  // ditolak ikut ditandai, bukan cuma toast.
  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Draft selalu bisa diedit; yang sudah posted (mode open) dibuka lewat tombol Edit.
  const [editing, setEditing] = useState(false)
  const status = (payment?.status ?? 'draft') as DocumentStatus
  const workspaceManaged = payment?.workspace_disbursement_exists === true
  const isEditable = !workspaceManaged && (isCreate || payment?.status === 'draft' || editing)

  useEffect(() => {
    if (payment) {
      reset({ payment_date: toDateInputValue(payment.payment_date), cash_bank_account_id: payment.cash_bank_account_id, contact_id: payment.contact_id, amount: payment.amount, external_reference: payment.external_reference ?? '', notes: payment.notes ?? '' })
      setLines(payment.lines.map((l) => ({
        account_id: l.account_id, account: l.account, amount: Number(l.amount), description: l.description ?? '', ...partyOf(l),
        withholding_code: l.withholding_code, withholding_amount: l.withholding_amount,
        withholding_base: l.withholding_base === Math.round(Number(l.amount)) ? null : l.withholding_base,
      })))
    }
  }, [payment, reset])

  // PPh yang kita potong dari penerima (add-on Pajak): uang yang keluar berkurang sebesar itu.
  const withholdingQuery = useWithholdingOptions(watch('payment_date'), watch('contact_id'))
  const withholdingOptions = withholdingQuery.data?.data
  const withheldOf = (line: EditableLine) => isEditable ? madeWithholding(line, withholdingOptions) : line.withholding_amount ?? 0
  const allocated = Number(lines.reduce((sum, line) => sum + (line.amount || 0), 0).toFixed(2))
  const withheld = lines.reduce((sum, line) => sum + withheldOf(line), 0)
  const cashOut = Number((allocated - withheld).toFixed(2))
  const showWithholding = lines.some((line) => line.withholding_code) || (isEditable && withholdingOptions?.active === true)

  // Auto-sum: "Jumlah" header adalah total dari seluruh baris alokasi dikurangi PPh yang dipotong.
  // Setiap kali baris berubah (tambah, hapus, edit nominal), nilai amount
  // di form header ikut diperbarui otomatis — user tidak perlu input manual.
  useEffect(() => {
    setValue('amount', cashOut)
  }, [cashOut, setValue])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<CashPaymentFormValues, EditableLine[]>({
    draftKey: `cash-bank.cash-payment.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const party = usePartyColumns({
    lines,
    sideOf: () => 'debit',
    headerContactId: watch('contact_id'),
    onPickContact: (index, patch) => setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line))),
    onPickDocument: (index, patch, balanceDue) => setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch, amount: line.amount || balanceDue } : line))),
  })

  const duplicateReference = useDuplicateReferenceConfirm()
  const { saveAndClose, navProps } = useRecordFormNavigation<CashPaymentFormValues>({
    id,
    basePath: '/cash-bank/cash-payments',
    createLabel: 'Pembayaran Lainnya Baru',
    sequenceQueryKey: ['cash-bank', 'payments', 'adjacent'],
    fetchAdjacent: async (recordId) => (await cashPaymentApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const linePayloads = lines.filter((l) => l.account_id).map((l) => ({ account_id: l.account_id!, amount: l.amount, description: l.description || null, ...partyPayload(l, party.typeOf(l), 'debit'), withholding_code: l.withholding_code ?? null, withholding_base: l.withholding_base ?? null }))
      const payload = { ...values, lines: linePayloads.length ? linePayloads : undefined }
      await duplicateReference.submit((confirmation) => creating
        ? create.mutateAsync({ ...payload, ...confirmation })
        : update.mutateAsync({ id: Number(id), payload: { ...payload, ...confirmation } }))
    },
    onSaved: () => {
      formDraft.clearDraft()
      setLineErrors({})
      setEditing(false)
    },
    successMessage: (creating) => (creating ? 'Pengeluaran kas berhasil dibuat.' : 'Pengeluaran kas berhasil diperbarui.'),
    onError: (saveError) => {
      // Tandai field penyebab dari backend supaya user tahu isian mana yang salah,
      // bukan hanya toast generik "Gagal menyimpan".
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError)
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan pengeluaran kas.'))
    },
    canSave: isEditable,
  })

  const handlePost = async () => { try { await post.mutateAsync(Number(id)); toast.success('Diposting.') } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal posting.')) } }
  const handleVoid = async (reason: string) => { await voidPayment.mutateAsync({ id: Number(id), reason }); toast.success('Berhasil di-void.'); setVoidOpen(false) }

  /**
   * Centang beberapa akun di AccountPickerDialog = beberapa baris sekaligus.
   * Baris yang sudah terisi akun lain tidak ditimpa — akun berikutnya
   * disisipkan sebagai baris baru supaya nominal yang sudah diketik pada baris
   * tersebut tidak ikut berpindah pasangan akunnya. Sama seperti
   * `CashReceiptFormPage.applyPickedAccounts`.
   */
  const applyPickedAccounts = (startIndex: number, accounts: Coa[]) => {
    if (accounts.length === 0) return

    setLines((prev) => {
      const next = [...prev]
      accounts.forEach((account, offset) => {
        const target = startIndex + offset
        const picked = { id: account.id, code: account.account_code, name: account.account_name }

        if (target < next.length) {
          if (offset > 0 && next[target].account_id !== null) {
            next.splice(target, 0, { ...DEFAULT_LINE, account_id: account.id, account: picked })
            return
          }
          next[target] = { ...next[target], account_id: account.id, account: picked }
          return
        }

        next.push({ ...DEFAULT_LINE, account_id: account.id, account: picked })
      })
      return next
    })
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'account', header: 'Akun Lawan', width: 200,
      render: ({ item, index, isReadOnly }) => (
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() => setPickerRow(index)}
          className={cn(
            'flex h-8 w-full items-center justify-between gap-1 text-left text-[12px]',
            FLUSH_INPUT_CLASS,
            'hover:bg-[#f8fbfc]',
            isReadOnly && 'cursor-not-allowed text-[#94a3b8] hover:bg-transparent',
            !item.account && !isReadOnly && 'text-[#94a3b8]',
          )}
        >
          <span className="truncate" title={item.account?.name}>
            {item.account?.name ?? 'Pilih akun...'}
          </span>
          <Search className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
        </button>
      ),
    },
    ...party.columns,
    { id: 'amount', header: 'Jumlah', width: 130, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.amount} onChange={(v) => onUpdate('amount', v)} disabled={isReadOnly} decimals={2} ariaLabel="Jumlah" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
    ...(showWithholding ? [{
      id: 'withholding', header: 'PPh Dipotong', width: 130, align: 'right' as const,
      render: ({ item, index, isReadOnly }: { item: EditableLine; index: number; isReadOnly?: boolean }) => (
        <WithholdingCell label={item.account?.name ?? `baris ${index + 1}`} line={item} amount={withheldOf(item)} readOnly={isReadOnly || !withholdingOptions} onOpen={() => setWithholdingRow(index)} />
      ),
    }] : []),
    { id: 'description', header: 'Keterangan', width: 180, render: ({ item, isReadOnly, onUpdate }) => <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Keterangan..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} /> },
  ]

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      formDraft.clearDraft()
      toast.success('Pengeluaran kas berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/cash-bank/cash-payments')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus pengeluaran kas.')) }
  }

  const actions: DocumentActionButton[] = []
  if (!isCreate && payment && can('cash_bank.payments.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && !workspaceManaged && canChange(payment?.status)) {
    if (payment?.status !== 'draft' && !editing && can('cash_bank.payments.edit')) actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    if (can('cash_bank.payments.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  if (isEditable && can(isCreate ? 'cash_bank.payments.create' : 'cash_bank.payments.edit')) actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  if (!isCreate && payment?.status === 'draft' && can('cash_bank.payments.approve')) actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => void handlePost(), isLoading: post.isPending })
  if (!isCreate && payment?.status === 'posted' && can('cash_bank.payments.delete')) actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })

  if (!isCreate && isLoading) return <FormLayout title="Pembayaran Lainnya" breadcrumb={[{ label: 'Kas & Bank' }, { label: 'Pembayaran Lainnya', path: '/cash-bank/cash-payments' }, { label: 'Memuat...' }]}><div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div></FormLayout>

  return (
    <>
      <FormLayout title={isCreate ? 'Buat Pembayaran Lainnya' : 'Pembayaran Lainnya'} documentNumber={payment?.number} status={status} readOnly={!isEditable}
        breadcrumb={[{ label: 'Kas & Bank' }, { label: 'Pembayaran Lainnya', path: '/cash-bank/cash-payments' }, { label: isCreate ? 'Buat' : (payment?.number ?? '') }]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="cash_payment" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={payment?.number} actions={actions} />
          </>
        }>
        <div className="space-y-2.5 [@media(max-height:620px)]:space-y-2">
          {workspaceManaged && <p role="status" className="rounded-md border border-border px-3 py-2 text-sm">Kas keluar dari Pencairan Workspace. Koreksi draf dilakukan melalui QC Accounting.</p>}
          {/* Header ringkas — mengikuti pola form jurnal: identitas dokumen
              satu baris agar tabel baris alokasi mendapat sisa tinggi layar. */}
          <section className="rounded-lg border border-[#d9e2e5] bg-white px-3 py-2.5 lg:px-4 [@media(max-height:620px)]:py-2">
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
              <FormField label="Tgl. Bayar" htmlFor="payment-date" required error={errors.payment_date?.message} className="w-[160px]">
                <Input
                  id="payment-date"
                  {...register('payment_date')}
                  type="date"
                  disabled={!isEditable}
                  className={cn('h-8 text-[12px]', fieldErrorClass(errors.payment_date))}
                />
              </FormField>

              <FormField label="Akun Kas/Bank" required error={errors.cash_bank_account_id?.message} className="w-[240px]">
                <SearchableSelect cacheKey="coa"
                  value={watch('cash_bank_account_id') ?? null}
                  onChange={(v) => setValue('cash_bank_account_id', v as number)}
                  onSearch={(q) => coaApi.search(q, { is_cash_bank: true })}
                  placeholder="Pilih akun kas/bank..."
                  disabled={!isEditable}
                  size="sm"
                  selectedOptions={payment?.cash_bank_account ? [{ value: payment.cash_bank_account.id, label: payment.cash_bank_account.name, sublabel: payment.cash_bank_account.code }] : []}
                />
              </FormField>

              <FormField label="Kontak" error={errors.contact_id?.message} className="w-[220px]">
                <SearchableSelect cacheKey="contact"
                  value={watch('contact_id') ?? null}
                  onChange={(v) => setValue('contact_id', v)}
                  onSearch={kontakApi.search}
                  placeholder="Pilih kontak..."
                  disabled={!isEditable}
                  size="sm"
                  selectedOptions={payment?.contact ? [{ value: payment.contact.id, label: payment.contact.name }] : []}
                />
              </FormField>

              <FormField label="Nomor Bukti" htmlFor="payment-reference" error={errors.external_reference?.message} className="w-[180px]">
                <Input
                  id="payment-reference"
                  {...register('external_reference')}
                  disabled={!isEditable}
                  placeholder="Nomor nota asli"
                  className={cn('h-8 text-[12px]', fieldErrorClass(errors.external_reference))}
                />
              </FormField>
            </div>
          </section>

          <LineItemsTable
            errors={lineErrors}
            items={lines}
            columns={columns}
            onAdd={() => setLines((prev) => [...prev, { ...DEFAULT_LINE }])}
            onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
            onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
            isReadOnly={!isEditable}
            addLabel="Tambah Baris"
            emptyLabel="Belum ada baris alokasi"
          />

          {/* Catatan dan ringkasan jumlah disandingkan — keduanya pendek. */}
          <div className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_280px]">
            <FormField label="Catatan" htmlFor="payment-notes" error={errors.notes?.message}>
              <Textarea
                id="payment-notes"
                {...register('notes')}
                disabled={!isEditable}
                placeholder="Catatan..."
                rows={2}
                className={cn('min-h-[58px] resize-none text-[12px]', fieldErrorClass(errors.notes))}
              />
            </FormField>

            <div className="h-fit rounded-lg border border-[#d9e2e5] bg-[#f8fafc] px-3 py-2 text-[12px]">
              <div className="flex items-center justify-between gap-3 py-0.5">
                <span className="text-[#64748b]">Total Alokasi</span>
                <span className="font-semibold tabular-nums text-[#334155]">{formatCurrency(allocated)}</span>
              </div>
              {withheld > 0 && (
                <div className="flex items-center justify-between gap-3 py-0.5">
                  <span className="text-[#64748b]">PPh dipotong</span>
                  <span className="font-semibold tabular-nums text-[#334155]">-{formatCurrency(withheld)}</span>
                </div>
              )}
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-[#e2e8f0] pt-1.5">
                <span className="text-[#64748b]">Jumlah kas keluar</span>
                <span className="font-semibold tabular-nums text-[#334155]">{formatCurrency(cashOut)}</span>
              </div>
            </div>
          </div>
        </div>
      </FormLayout>
      <AccountPickerDialog
        open={pickerRow !== null}
        onClose={() => setPickerRow(null)}
        onConfirm={(accounts) => {
          if (pickerRow !== null) applyPickedAccounts(pickerRow, accounts)
          setPickerRow(null)
        }}
      />

      {withholdingRow !== null && withholdingOptions && (
        <MadeWithholdingDialog
          options={withholdingOptions}
          line={lines[withholdingRow]}
          onClose={() => setWithholdingRow(null)}
          onSave={(value) => {
            setLines((prev) => prev.map((line, index) => index === withholdingRow ? { ...line, ...value } : line))
            setWithholdingRow(null)
          }}
        />
      )}

      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={payment?.number ?? ''} hasEffects={payment?.status === 'posted'} isLoading={remove.isPending} />
      {duplicateReference.dialog}
      <VoidConfirmDialog isOpen={isVoidOpen} onClose={() => setVoidOpen(false)} onConfirm={(reason) => void handleVoid(reason)} documentNumber={payment?.number ?? ''} isLoading={voidPayment.isPending} />
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={payment ? cashPaymentPrint(payment) : null} defaultPaper="half-a4" />
    </>
  )
}
