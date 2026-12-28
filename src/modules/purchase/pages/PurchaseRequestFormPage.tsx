import { useEffect, useState } from 'react'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { FormSummary } from '@/components/shared/form/FormSummary'
import { LineItemsTable, type LineItemColumn, FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, todayInputValue, toDateInputValue } from '@/lib/utils'
import { usePurchaseRequest, usePurchaseRequestMutations } from '../hooks/usePurchaseRequestList'
import { toPurchaseRequestPayload } from '../services/purchaseRequestAdapter'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { departemenApi } from '@/modules/master-data/services/departemenApi'
import { purchaseRequestSchema, type PurchaseRequestFormValues } from '../schemas/purchaseRequestSchema'
import { purchaseRequestApi } from '../services/purchaseRequestApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { purchaseRequestPrint } from '../print/purchasePrint'

interface EditableLine {
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  estimated_price: number
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, description: '', quantity: 1, estimated_price: 0 }

function lineSubtotal(l: EditableLine) {
  return l.quantity * l.estimated_price
}

export default function PurchaseRequestFormPage() {
  const { id } = useParams()
  // `/purchase/requests/create` dan `/purchase/requests/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <PurchaseRequestFormPageContent key={id ?? 'create'} />
}

function PurchaseRequestFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = usePurchaseRequest(id ? Number(id) : undefined)
  const pr = data?.data
  const { create, update, submit, approve, reject, cancel } = usePurchaseRequestMutations()

  const { register, handleSubmit, control, getValues, setValue, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<PurchaseRequestFormValues>({
    resolver: zodResolver(purchaseRequestSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, applyProduct: (product, line) => ({ ...line, estimated_price: product.purchase_price ?? 0 }) })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})

  const status = (pr?.status ?? 'draft') as DocumentStatus
  // Disetujui ikut bisa diubah bila backend menandainya (mode Sederhana: permintaan langsung disetujui).
  const isEditable = isCreate || pr?.status === 'draft' || (pr?.status === 'approved' && pr.is_editable === true)
  const subtotal = lines.reduce((s, l) => s + lineSubtotal(l), 0)

  useEffect(() => {
    if (pr) {
      reset({ date: toDateInputValue(pr.date), department_id: pr.department_id, notes: pr.notes ?? '' })
      setLines(pr.lines.map((l) => ({
        product_id: l.product_id,
        product: l.product ?? null,
        description: l.description,
        quantity: l.quantity,
        estimated_price: l.estimated_price,
      })))
    }
  }, [pr, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<PurchaseRequestFormValues, EditableLine[]>({
    draftKey: `purchase.request.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<PurchaseRequestFormValues>({
    id,
    basePath: '/purchase/requests',
    createLabel: 'Permintaan Pembelian Baru',
    sequenceQueryKey: ['purchase', 'requests', 'adjacent'],
    fetchAdjacent: async (recordId) => (await purchaseRequestApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const payload = toPurchaseRequestPayload(values, lines.map(({ product, ...line }) => line))
      if (creating) await create.mutateAsync(payload)
      else await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: (creating) => (creating ? 'Permintaan Pembelian berhasil dibuat.' : 'Permintaan Pembelian berhasil diperbarui.'),
    onError: (saveError) => {
      // Backend memakai nama kolom DB (`request_date`), form memakai `date`.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { request_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan Permintaan Pembelian.'))
    },
    canSave: isEditable,
  })

  const handleSubmitPR = async () => {
    try { await submit.mutateAsync(Number(id)); toast.success('PR berhasil disubmit.') }
    catch (submitError) { toast.error(getApiErrorMessage(submitError, 'Gagal submit PR.')) }
  }
  const handleApprovePR = async () => {
    try { await approve.mutateAsync(Number(id)); toast.success('PR berhasil di-approve.') }
    catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve PR.')) }
  }
  const handleReject = async () => {
    try { await reject.mutateAsync(Number(id)); toast.success('PR ditolak.') }
    catch (rejectError) { toast.error(getApiErrorMessage(rejectError, 'Gagal menolak PR.')) }
  }
  const handleCancel = async () => {
    try { await cancel.mutateAsync(Number(id)); toast.success('PR dibatalkan.') }
    catch (cancelError) { toast.error(getApiErrorMessage(cancelError, 'Gagal membatalkan PR.')) }
  }

  const { openRecordTab: openFollowUpTab } = useRecordTab()
  const actions: DocumentActionButton[] = []
  if (!isCreate && (pr?.status === 'submitted' || pr?.status === 'approved') && can('purchase.orders.create') && can('purchase.documents.convert')) {
    actions.push({ id: 'create_po', label: 'Buat Pesanan Pembelian', variant: 'primary', onClick: () => openFollowUpTab({ label: 'Pesanan Pembelian Baru', path: `/purchase/orders/create?from_request=${id}` }) })
  }
  if (!isCreate && pr && can('purchase.requests.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (isEditable && can(isCreate ? 'purchase.requests.create' : 'purchase.requests.edit')) {
    actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (pr?.status === 'draft' && can('purchase.requests.edit')) {
      actions.push({ id: 'submit', label: 'Submit', variant: 'primary', onClick: () => void handleSubmitPR(), isLoading: submit.isPending })
    }
    if (pr?.status === 'submitted' && can('purchase.requests.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => void handleApprovePR(), isLoading: approve.isPending })
      actions.push({ id: 'reject', label: 'Tolak', variant: 'destructive', onClick: () => void handleReject(), isLoading: reject.isPending })
    }
    if ((['draft', 'submitted'].includes(pr?.status ?? '') || (pr?.status === 'approved' && pr.is_editable === true)) && can('purchase.requests.delete')) {
      actions.push({ id: 'cancel', label: 'Batalkan', variant: 'destructive', onClick: () => void handleCancel(), isLoading: cancel.isPending })
    }
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'product', header: 'Produk', width: 200,
      render: ({ item, index, isReadOnly }) => <ProductPickCell product={item.product} disabled={isReadOnly} onClick={() => productPicker.openAt(index)} />,
    },
    {
      id: 'description', header: 'Deskripsi', width: 200,
      render: ({ item, isReadOnly, onUpdate }) => (
        <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Deskripsi..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} />
      ),
    },
    {
      id: 'quantity', header: 'Qty', width: 80, align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'estimated_price', header: 'Est. Harga', width: 130, align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.estimated_price} onChange={(v) => onUpdate('estimated_price', v)} disabled={isReadOnly} decimals={2} ariaLabel="estimated_price" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Permintaan Pembelian" breadcrumb={[{ label: 'Pembelian' }, { label: 'Permintaan Pembelian', path: '/purchase/requests' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
    <FormLayout
      title={isCreate ? 'Buat Permintaan Pembelian' : 'Permintaan Pembelian'}
      documentNumber={pr?.number}
      status={status}
      breadcrumb={[{ label: 'Pembelian' }, { label: 'Permintaan Pembelian', path: '/purchase/requests' }, { label: isCreate ? 'Buat Permintaan Pembelian' : (pr?.number ?? '') }]}
      headerActions={
        <>
          <RecordNavButtons {...navProps} isBusy={isSubmitting} />
          <DocumentActionBar placement="header" documentStatus={status} documentNumber={pr?.number} actions={actions} />
        </>
      }
    >
      <div className="space-y-3">
        <FormSection title="Header">
          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal <span className="text-red-500">*</span></Label>
            <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
            <FieldError message={errors.date?.message} />
          </div>

          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Departemen</Label>
            <SearchableSelect cacheKey="department"
              value={watch('department_id') ?? null}
              onChange={(v) => setValue('department_id', v)}
              onSearch={departemenApi.search}
              placeholder="Pilih departemen..."
              disabled={!isEditable}
              error={errors.department_id?.message}
              selectedOptions={pr?.department ? [{ value: pr.department.id, label: pr.department.name }] : []}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-2">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan / Alasan</Label>
            <Textarea {...register('notes')} disabled={!isEditable} placeholder="Alasan kebutuhan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
            <FieldError message={errors.notes?.message} />
          </div>
        </FormSection>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
          <LineItemsTable
          errors={lineErrors}
            items={lines}
            columns={columns}
            onAdd={productPicker.openAppend}
            onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
            onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
            getSubtotal={lineSubtotal}
            isReadOnly={!isEditable}
            addLabel="Tambah Item"
          />
          <FormSummary subtotal={subtotal} grandTotal={subtotal} />
        </div>
      </div>
    <ProductPickerDialog {...productPicker.dialogProps} />
      </FormLayout>
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={pr ? purchaseRequestPrint(pr) : null} />
    </>
  )
}
