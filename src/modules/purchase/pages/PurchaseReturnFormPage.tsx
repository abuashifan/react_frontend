import { useEffect, useState } from 'react'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { ReturnSourceStart } from '@/components/shared/document/ReturnSourceStart'
import { ReturnRefundSection } from '@/components/shared/document/ReturnRefundSection'
import { purchaseReturnSources } from '../services/purchaseSourceApi'
import { useParams, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { FormSummary } from '@/components/shared/form/FormSummary'
import { LineItemsTable, type LineItemColumn, FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { UNPOSTED_STATUSES, useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { usePostingSteps } from '@/modules/settings/hooks/usePostingSteps'
import { TransactionDateNotice } from '@/components/shared/form/TransactionDateNotice'
import { useRecordTab } from '@/hooks/useRecordTab'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, todayInputValue, toDateInputValue } from '@/lib/utils'
import { usePurchaseReturn, usePurchaseReturnMutations } from '../hooks/usePurchaseReturnList'
import { toPurchaseReturnPayload } from '../services/purchaseReturnAdapter'
import { purchaseReturnSchema, type PurchaseReturnFormValues } from '../schemas/purchaseReturnSchema'
import type { PurchaseReturnLine } from '../types/purchaseReturn.types'
import { purchaseReturnApi } from '../services/purchaseReturnApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { purchaseReturnPrint } from '../print/purchasePrint'

/**
 * Baris retur. Produk, deskripsi, dan harga berasal dari tagihan dan hanya ditampilkan; yang bisa diubah
 * hanya `quantity`. Nilai per unit dihitung dari baris yang tersimpan supaya total di layar mengikuti
 * jumlah yang diubah, sama seperti hitungan backend.
 */
interface EditableLine {
  vendor_bill_line_id: number | null
  goods_receipt_line_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  unit_price: number
  unit_total: number
  unit_discount: number
  unit_tax: number
}

function lineTotal(l: EditableLine) {
  return l.quantity * l.unit_total
}

function toEditableLines(source: PurchaseReturnLine[]): EditableLine[] {
  return source.map((l) => {
    const perUnit = (value: number) => (l.quantity > 0 ? value / l.quantity : 0)

    return {
      vendor_bill_line_id: l.vendor_bill_line_id ?? null,
      goods_receipt_line_id: l.goods_receipt_line_id ?? null,
      product: l.product ?? null,
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      unit_total: perUnit(l.subtotal),
      unit_discount: perUnit(l.discount_amount),
      unit_tax: perUnit(l.tax_amount),
    }
  })
}

export default function PurchaseReturnFormPage() {
  const { id } = useParams()
  // `/purchase/returns/create` dan `/purchase/returns/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <PurchaseReturnFormPageContent key={id ?? 'create'} />
}

function PurchaseReturnFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const location = useLocation()
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah berefek dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)

  const { data, isLoading } = usePurchaseReturn(id ? Number(id) : undefined)
  const ret = data?.data
  const { approve, post, void: voidRet, remove, update, refund, voidRefund } = usePurchaseReturnMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { register, handleSubmit, control, getValues, setError, reset, formState: { errors, isSubmitting } } = useForm<PurchaseReturnFormValues>({
    resolver: zodResolver(purchaseReturnSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: purchaseReturnSources, targetLabel: 'Retur Pembelian', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/purchase/returns/${newId}` })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})

  const status = (ret?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || ret?.status === 'draft' || editing
  const grandTotal = lines.reduce((s, l) => s + lineTotal(l), 0)
  const discountTotal = lines.reduce((s, l) => s + l.quantity * l.unit_discount, 0)
  const taxTotal = lines.reduce((s, l) => s + l.quantity * l.unit_tax, 0)
  // Dari total, bukan harga x jumlah: PPN bisa sudah ada di dalam harga (LPG 3 kg) atau di dalam nilai barang.
  const subtotal = grandTotal - taxTotal + discountTotal

  useEffect(() => {
    if (ret) {
      reset({ date: toDateInputValue(ret.date), notes: ret.notes ?? '' })
      // Detail yang dimuat adalah sumber kebenaran untuk baris yang bisa diedit.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLines(toEditableLines(ret.lines))
    }
  }, [ret, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<PurchaseReturnFormValues, EditableLine[]>({
    draftKey: `purchase.return.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines),
  })

  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<PurchaseReturnFormValues>({
    id,
    basePath: '/purchase/returns',
    createLabel: 'Retur Pembelian Baru',
    sequenceQueryKey: ['purchase', 'returns', 'adjacent'],
    fetchAdjacent: async (recordId) => (await purchaseReturnApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      // Retur baru selalu dibuat lewat pemilih dokumen sumber, jadi simpan hanya untuk retur yang sudah ada.
      if (creating) return
      const payload = toPurchaseReturnPayload(values, lines.map((l) => ({ vendor_bill_line_id: l.vendor_bill_line_id, goods_receipt_line_id: l.goods_receipt_line_id, quantity: l.quantity })))
      await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      setEditing(false)
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: () => 'Retur pembelian berhasil diperbarui.',
    onError: (saveError) => {
      // Backend memakai nama kolom DB (`return_date`), form memakai `date`.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { return_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan retur pembelian.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => { try { await approve.mutateAsync(Number(id)); toast.success('Retur di-approve.') } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve retur.')) } }
  const handlePost = async () => { try { await post.mutateAsync(Number(id)); toast.success('Retur berhasil diposting.') } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal posting retur.')) } }
  const handleVoid = async (reason: string) => {
    await voidRet.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Retur berhasil di-void.')
    setVoidOpen(false)
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      toast.success('Retur pembelian berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/purchase/returns')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus retur pembelian.')) }
  }

  const steps = usePostingSteps(ret?.status, editing)
  const canSaveFirst = isEditable && can('purchase.returns.edit')
  const actions: DocumentActionButton[] = []
  if (!isCreate && ret && can('purchase.returns.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(ret?.status, UNPOSTED_STATUSES)) {
    if (ret?.status !== 'draft' && !editing && can('purchase.returns.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('purchase.returns.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (!isCreate && isEditable && can('purchase.returns.edit')) {
    actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (steps.showApprove && can('purchase.returns.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => saveThenRun(() => void handleApprove(), canSaveFirst), isLoading: approve.isPending })
    }
    if (steps.showPost && can('purchase.returns.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => saveThenRun(() => void handlePost(), canSaveFirst), isLoading: post.isPending })
    }
    if (ret?.status === 'posted' && can('purchase.returns.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'product',
      header: 'Produk',
      width: 220,
      render: ({ item }) => (
        <div className="px-2 py-1 text-[12px] text-[#24323a]">
          {item.product?.name ?? item.description}
          {item.product && item.description !== item.product.name && <span className="block text-[11px] text-[#64748b]">{item.description}</span>}
        </div>
      ),
    },
    {
      id: 'quantity',
      header: 'Qty Retur',
      width: 110,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />,
    },
    {
      id: 'unit_price',
      header: 'Harga Tagihan',
      width: 120,
      align: 'right',
      render: ({ item }) => <div className="px-2 py-1 text-right text-[12px] tabular-nums text-[#475569]">{formatCurrency(item.unit_price)}</div>,
    },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Retur Pembelian" breadcrumb={[{ label: 'Pembelian' }, { label: 'Retur', path: '/purchase/returns' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  if (isCreate) {
    return (
      <FormLayout title="Buat Retur Pembelian" breadcrumb={[{ label: 'Pembelian' }, { label: 'Retur', path: '/purchase/returns' }, { label: 'Buat Retur' }]}>
        <ReturnSourceStart
          sourceName="tagihan pembelian"
          sourceDocs={sourceDocs}
          emptyHint="Belum ada tagihan pembelian yang sudah diposting dan masih punya barang yang bisa diretur. Posting tagihannya dulu."
        />
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title="Retur Pembelian"
        documentNumber={ret?.number}
        status={status}
        breadcrumb={[{ label: 'Pembelian' }, { label: 'Retur', path: '/purchase/returns' }, { label: isCreate ? 'Buat Retur' : (ret?.number ?? '') }]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="purchase_return" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={ret?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          {sourceDocs.inline}
          <FormSection title="Header">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemasok</Label>
              <p className="text-[13px] font-medium text-[#24323a]">{ret?.vendor?.name ?? '-'}</p>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal <span className="text-red-500">*</span></Label>
              <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
              <FieldError message={errors.date?.message} />
              <TransactionDateNotice control={control} name="date" enabled={isEditable} />
            </div>
            {(ret?.vendor_bill_number || ret?.goods_receipt_number) && (
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dokumen Sumber</Label>
                <p className="text-[13px] text-[#5c9ead]">{ret.vendor_bill_number ?? ret.goods_receipt_number}</p>
              </div>
            )}
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
          </FormSection>
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
            <LineItemsTable
          errors={lineErrors} items={lines} columns={columns} onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))} onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))} getSubtotal={lineTotal} isReadOnly={!isEditable} bordered
          />
            <FormSummary subtotal={subtotal} discountAmount={discountTotal} taxAmount={taxTotal} grandTotal={grandTotal} />
          </div>
          {ret?.status === 'posted' && (
            <ReturnRefundSection
              direction="in"
              refundable={ret.refundable_amount}
              refunded={ret.refunded_amount}
              refunds={ret.refunds}
              canRecord={can('purchase.returns.approve')}
              canVoid={can('purchase.returns.delete')}
              onRecord={async (input) => { await refund.mutateAsync({ id: Number(id), payload: input }) }}
              onVoid={async (refundId, reason) => { await voidRefund.mutateAsync({ id: Number(id), refundId, reason }) }}
            />
          )}
        </div>
      </FormLayout>
      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={ret?.number ?? ''} hasEffects={!['draft', 'approved'].includes(ret?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog isOpen={isVoidOpen} onClose={() => setVoidOpen(false)} onConfirm={(reason) => void handleVoid(reason)} documentNumber={ret?.number ?? ''} isLoading={voidRet.isPending} />
      {sourceDocs.element}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={ret ? purchaseReturnPrint(ret) : null} />
    </>
  )
}
