import { useEffect, useState } from 'react'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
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
import { useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { useRecordTab } from '@/hooks/useRecordTab'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, todayInputValue } from '@/lib/utils'
import { usePurchaseReturn, usePurchaseReturnMutations } from '../hooks/usePurchaseReturnList'
import { toPurchaseReturnPayload } from '../services/purchaseReturnAdapter'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { purchaseReturnSchema, type PurchaseReturnFormValues } from '../schemas/purchaseReturnSchema'
import { purchaseReturnApi } from '../services/purchaseReturnApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { purchaseReturnPrint } from '../print/purchasePrint'

interface EditableLine {
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  unit_price: number
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, description: '', quantity: 1, unit_price: 0 }

function lineSubtotal(l: EditableLine) {
  return l.quantity * l.unit_price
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
  const { create, approve, post, void: voidRet, remove, update } = usePurchaseReturnMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { register, handleSubmit, control, getValues, setValue, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<PurchaseReturnFormValues>({
    resolver: zodResolver(purchaseReturnSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: purchaseReturnSources, targetLabel: 'Retur Pembelian', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/purchase/returns/${newId}` })
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, applyProduct: (product, line) => ({ ...line, unit_price: product.purchase_price ?? 0 }) })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})

  const status = (ret?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || ret?.status === 'draft' || editing
  const subtotal = lines.reduce((s, l) => s + lineSubtotal(l), 0)

  useEffect(() => {
    if (ret) {
      reset({ vendor_id: ret.vendor_id, date: ret.date, notes: ret.notes ?? '' })
      setLines(ret.lines.map((l) => ({ product_id: l.product_id, product: l.product ?? null, description: l.description, quantity: l.quantity, unit_price: l.unit_price })))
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
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<PurchaseReturnFormValues>({
    id,
    basePath: '/purchase/returns',
    createLabel: 'Retur Pembelian Baru',
    sequenceQueryKey: ['purchase', 'returns', 'adjacent'],
    fetchAdjacent: async (recordId) => (await purchaseReturnApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const payload = toPurchaseReturnPayload(values, lines.map(({ product, ...line }) => line))
      if (creating) await create.mutateAsync(payload)
      else await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      setEditing(false)
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: () => 'Retur pembelian berhasil dibuat.',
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

  const actions: DocumentActionButton[] = []
  if (isCreate && sourceDocs.available) actions.push({ id: 'from_source', label: 'Ambil dari Dokumen', variant: 'neutral', onClick: sourceDocs.open })
  if (!isCreate && ret && can('purchase.returns.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(ret?.status)) {
    if (ret?.status !== 'draft' && !editing && can('purchase.returns.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('purchase.returns.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (isEditable && can(isCreate ? 'purchase.returns.create' : 'purchase.returns.edit')) {
    actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (ret?.status === 'draft' && can('purchase.returns.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => void handleApprove(), isLoading: approve.isPending })
    }
    if (ret?.status === 'approved' && can('purchase.returns.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => void handlePost(), isLoading: post.isPending })
    }
    if (ret?.status === 'posted' && can('purchase.returns.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  const columns: LineItemColumn<EditableLine>[] = [
    { id: 'product', header: 'Produk', width: 200, render: ({ item, index, isReadOnly }) => <ProductPickCell product={item.product} disabled={isReadOnly} onClick={() => productPicker.openAt(index)} /> },
    { id: 'description', header: 'Deskripsi', width: 200, render: ({ item, isReadOnly, onUpdate }) => <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Deskripsi..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} /> },
    { id: 'quantity', header: 'Qty', width: 80, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
    { id: 'unit_price', header: 'Harga', width: 120, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.unit_price} onChange={(v) => onUpdate('unit_price', v)} disabled={isReadOnly} decimals={2} ariaLabel="unit_price" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Retur Pembelian" breadcrumb={[{ label: 'Pembelian' }, { label: 'Retur', path: '/purchase/returns' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Retur Pembelian' : 'Retur Pembelian'}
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
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemasok <span className="text-red-500">*</span></Label>
              <SearchableSelect cacheKey="contact" value={watch('vendor_id') ?? null} onChange={(v) => setValue('vendor_id', v as number)} onSearch={(q) => kontakApi.search(q, 'supplier')} placeholder="Pilih pemasok..." disabled={!isEditable} error={errors.vendor_id?.message} selectedOptions={ret?.vendor ? [{ value: ret.vendor.id, label: ret.vendor.name }] : []} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal <span className="text-red-500">*</span></Label>
              <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
              <FieldError message={errors.date?.message} />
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
          errors={lineErrors} items={lines} columns={columns} onAdd={productPicker.openAppend} onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))} onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))} getSubtotal={lineSubtotal} isReadOnly={!isEditable} addLabel="Tambah Item" bordered
          />
            <FormSummary subtotal={subtotal} grandTotal={subtotal} />
          </div>
        </div>
      <ProductPickerDialog {...productPicker.dialogProps} />
      </FormLayout>
      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={ret?.number ?? ''} hasEffects={!['draft', 'approved'].includes(ret?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog isOpen={isVoidOpen} onClose={() => setVoidOpen(false)} onConfirm={(reason) => void handleVoid(reason)} documentNumber={ret?.number ?? ''} isLoading={voidRet.isPending} />
      {sourceDocs.element}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={ret ? purchaseReturnPrint(ret) : null} />
    </>
  )
}
