import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { LineItemsTable, type LineItemColumn, FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { UNPOSTED_STATUSES, useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { usePostingSteps } from '@/modules/settings/hooks/usePostingSteps'
import { TransactionDateNotice } from '@/components/shared/form/TransactionDateNotice'
import { useRecordTab } from '@/hooks/useRecordTab'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { gudangApi } from '@/modules/master-data/services/gudangApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker, toLineProduct } from '@/modules/master-data/components/useProductLinePicker'
import { useStockAdjustment, useStockAdjustmentMutations } from '../hooks/useStockAdjustmentList'
import { stockAdjustmentSchema, stockAdjustmentLineSchema, type StockAdjustmentFormValues } from '../schemas/stockAdjustmentSchema'
import { stockAdjustmentApi } from '../services/stockAdjustmentApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation, FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import type { StockAdjustmentLineType } from '../types/stockAdjustment.types'
import { cn, fieldErrorClass, toDateInputValue, todayInputValue } from '@/lib/utils'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { stockAdjustmentPrint } from '../print/inventoryPrint'

interface EditableLine {
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  warehouse_id: number | null
  adjustment_type: StockAdjustmentLineType
  quantity: number
  unit_cost: number
  reason: string
}

interface SelectOption { value: number; label: string; sublabel?: string }

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, warehouse_id: null, adjustment_type: 'increase', quantity: 1, unit_cost: 0, reason: '' }

export default function StockAdjustmentFormPage() {
  const { id } = useParams()
  // `/inventory/adjustments/create` dan `/inventory/adjustments/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <StockAdjustmentFormPageContent key={id ?? 'create'} />
}

function StockAdjustmentFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useStockAdjustment(id ? Number(id) : undefined)
  const adj = data?.data
  const { create, update, approve, post, void: voidAdj, remove } = useStockAdjustmentMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { control, getValues, register, handleSubmit, setValue, reset, setError, formState: { errors, isSubmitting } } = useForm<StockAdjustmentFormValues>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: { adjustment_date: todayInputValue() },
  })
  const warehouseId = useWatch({ control, name: 'warehouse_id' })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: { ...DEFAULT_LINE, warehouse_id: warehouseId ?? null }, setLines, fillDescription: false, stockItemsOnly: true })
  const [lineErrors, setLineErrors] = useState<Record<number, Partial<Record<keyof EditableLine, string>>>>({})
  // Gudang default mengisi baris yang gudangnya kosong atau masih mengikuti default sebelumnya.
  const applyDefaultWarehouse = (next: number | null) => {
    const previous = warehouseId ?? null
    setValue('warehouse_id', next)
    setLines((prev) => prev.map((line) => (line.warehouse_id === null || line.warehouse_id === previous ? { ...line, warehouse_id: next } : line)))
    if (next !== null) {
      setLineErrors((prev) => Object.fromEntries(Object.entries(prev).map(([index, fields]) => [index, { ...fields, warehouse_id: undefined }])))
    }
  }
  // Terpisah dari `lineErrors` di atas: yang itu hasil validasi sisi klien dan
  // dirender per-sel, sedangkan ini error baris dari backend (lines.0.quantity)
  // yang ditandai oleh LineItemsTable.
  const [apiLineErrors, setApiLineErrors] = useState<LineItemErrorMap>({})
  const [preloadedWarehouses, setPreloadedWarehouses] = useState<Map<number, SelectOption>>(new Map())
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah berefek dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)
  const [isApproveConfirmOpen, setApproveConfirmOpen] = useState(false)
  const [isPostConfirmOpen, setPostConfirmOpen] = useState(false)

  const status = (adj?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || adj?.status === 'draft' || editing

  useEffect(() => {
    if (adj) {
      reset({
        adjustment_date: toDateInputValue(adj.adjustment_date),
        reason: adj.reason ?? '',
        notes: adj.notes ?? '',
        warehouse_id: adj.warehouse_id ?? null,
      })
      const timer = window.setTimeout(() => {
        setLines(adj.lines.map((l) => ({
          product_id: l.product_id,
          product: toLineProduct(l.product, l.product_id),
          warehouse_id: l.warehouse_id,
          adjustment_type: l.adjustment_type,
          quantity: l.quantity,
          unit_cost: l.unit_cost ?? 0,
          reason: l.reason ?? '',
        })))

        // Label gudang untuk SearchableSelect; label produk sudah ada di baris (`product`).
        const warehouseMap = new Map<number, SelectOption>()
        adj.lines.forEach((l) => {
          if (l.warehouse_id && l.warehouse) {
            warehouseMap.set(l.warehouse_id, {
              value: l.warehouse_id,
              label: (l.warehouse as { name?: string }).name ?? String(l.warehouse_id),
            })
          }
        })
        setPreloadedWarehouses(warehouseMap)
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [adj, reset])

  const formDraft = usePersistentFormDraft<StockAdjustmentFormValues, EditableLine[]>({
    draftKey: `inventory.stock-adjustment.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [{ ...DEFAULT_LINE }]),
    enabled: isEditable,
  })

  const handleDiscardDraft = () => {
    if (adj) {
      reset({
        adjustment_date: toDateInputValue(adj.adjustment_date),
        reason: adj.reason ?? '',
        notes: adj.notes ?? '',
        warehouse_id: adj.warehouse_id ?? null,
      })
      setLines(adj.lines.map((l) => ({
        product_id: l.product_id,
        product: toLineProduct(l.product, l.product_id),
        warehouse_id: l.warehouse_id,
        adjustment_type: l.adjustment_type,
        quantity: l.quantity,
        unit_cost: l.unit_cost ?? 0,
        reason: l.reason ?? '',
      })))
    } else {
      reset({ adjustment_date: todayInputValue() })
      setLines([{ ...DEFAULT_LINE }])
    }
    formDraft.discardDraft()
    formDraft.clearDraft()
    toast.success('Draft lokal dibuang.')
  }

  const validateLines = (): boolean => {
    const errs: Record<number, Partial<Record<keyof EditableLine, string>>> = {}
    let valid = true
    lines.forEach((l, i) => {
      const result = stockAdjustmentLineSchema.safeParse(l)
      if (!result.success) {
        valid = false
        const fieldErrors: Partial<Record<keyof EditableLine, string>> = {}
        result.error.issues.forEach((e) => {
          const field = e.path[0] as keyof EditableLine
          if (!fieldErrors[field]) fieldErrors[field] = e.message
        })
        errs[i] = fieldErrors
      }
    })
    setLineErrors(errs)
    return valid
  }

  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<StockAdjustmentFormValues>({
    id,
    basePath: '/inventory/adjustments',
    createLabel: 'Penyesuaian Stok Baru',
    sequenceQueryKey: ['inventory', 'stock-adjustments', 'adjacent'],
    fetchAdjacent: async (recordId) => (await stockAdjustmentApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      // Validasi baris milik form ini jalan sebelum request; melemparnya sebagai
      // FormValidationAbort menghentikan simpan sekaligus navigasi.
      if (lines.length === 0) {
        toast.error('Tambahkan minimal satu item.')
        throw new FormValidationAbort()
      }
      if (!validateLines()) {
        toast.error('Periksa kembali item yang belum lengkap.')
        throw new FormValidationAbort()
      }

      const linePayloads = lines.map((l) => ({
        product_id: l.product_id!,
        warehouse_id: l.warehouse_id!,
        adjustment_type: l.adjustment_type,
        quantity: l.quantity,
        unit_cost: l.unit_cost || null,
        reason: l.reason || null,
      }))
      if (creating) await create.mutateAsync({ ...values, lines: linePayloads })
      else await update.mutateAsync({ id: Number(id), payload: { ...values, lines: linePayloads } })
    },
    onSaved: () => {
      setEditing(false)
      formDraft.clearDraft()
      setApiLineErrors({})
    },
    successMessage: (creating) => (creating ? 'Penyesuaian berhasil dibuat.' : 'Penyesuaian berhasil diperbarui.'),
    onError: (saveError) => {
      // Tandai field penyebab dari backend supaya user tahu isian mana yang salah,
      // bukan hanya toast generik "Gagal menyimpan".
      setApiLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError)
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan penyesuaian.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => {
    try { await approve.mutateAsync(Number(id)); formDraft.clearDraft(); toast.success('Penyesuaian di-approve.') }
    catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve.')) }
  }
  const handlePost = async () => {
    try { await post.mutateAsync(Number(id)); formDraft.clearDraft(); toast.success('Penyesuaian berhasil diposting.') }
    catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal posting.')) }
  }
  const handleVoid = async (reason: string) => {
    await voidAdj.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Penyesuaian berhasil di-void.')
    setVoidOpen(false)
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'product', header: 'Produk', width: 180,
      render: ({ item, index, isReadOnly }) => (
        <ProductPickCell
          product={item.product}
          disabled={isReadOnly}
          onClick={() => productPicker.openAt(index)}
          error={item.product_id ? undefined : lineErrors[index]?.product_id}
        />
      ),
    },
    {
      id: 'warehouse', header: 'Gudang', width: 150,
      render: ({ item, index, isReadOnly, onUpdate }) => (
        <div>
          <SearchableSelect cacheKey="warehouse"
          flush
            value={item.warehouse_id}
            onChange={(v) => { onUpdate('warehouse_id', v); setLineErrors((prev) => { const n = { ...prev }; if (n[index]) { const f = { ...n[index] }; delete f.warehouse_id; n[index] = f } return n }) }}
            onSearch={gudangApi.search}
            selectedOptions={item.warehouse_id && preloadedWarehouses.has(item.warehouse_id) ? [preloadedWarehouses.get(item.warehouse_id)!] : []}
            placeholder="Pilih gudang..."
            disabled={isReadOnly}
            size="sm"
          />
          {lineErrors[index]?.warehouse_id && <p className="mt-0.5 text-[10px] text-red-500">{lineErrors[index].warehouse_id}</p>}
        </div>
      ),
    },
    {
      id: 'adj_type', header: 'Tipe', width: 100,
      render: ({ item, isReadOnly, onUpdate }) => (
        <Select value={item.adjustment_type} onValueChange={(v) => onUpdate('adjustment_type', v as StockAdjustmentLineType)} disabled={isReadOnly}>
          <SelectTrigger className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="increase">Tambah</SelectItem>
            <SelectItem value="decrease">Kurang</SelectItem>
          </SelectContent>
        </Select>
      ),
    },
    {
      id: 'quantity', header: 'Qty', width: 80, align: 'right',
      render: ({ item, index, isReadOnly, onUpdate }) => (
        <div>
          <AmountInput value={item.quantity} onChange={(v) => { onUpdate('quantity', v); setLineErrors((prev) => { const n = { ...prev }; if (n[index]) { const f = { ...n[index] }; delete f.quantity; n[index] = f } return n }) }} disabled={isReadOnly} decimals={2} ariaLabel="Qty" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
          {lineErrors[index]?.quantity && <p className="mt-0.5 text-[10px] text-red-500">{lineErrors[index].quantity}</p>}
        </div>
      ),
    },
    { id: 'unit_cost', header: 'Harga', width: 110, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.unit_cost} onChange={(v) => onUpdate('unit_cost', v)} disabled={isReadOnly} decimals={2} ariaLabel="unit_cost" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
    { id: 'reason', header: 'Alasan', width: 150, render: ({ item, isReadOnly, onUpdate }) => <Input value={item.reason} onChange={(e) => onUpdate('reason', e.target.value)} disabled={isReadOnly} placeholder="Alasan..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} /> },
  ]

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      toast.success('Penyesuaian stok berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/inventory/stock-adjustments')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus penyesuaian stok.')) }
  }

  const steps = usePostingSteps(adj?.status, editing)
  const canSaveFirst = isEditable && can('inventory.adjustments.edit')
  const actions: DocumentActionButton[] = []
  if (!isCreate && adj && can('inventory.adjustments.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(adj?.status, UNPOSTED_STATUSES)) {
    if (adj?.status !== 'draft' && !editing && can('inventory.adjustments.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('inventory.adjustments.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (isEditable) {
    const savePerm = isCreate ? 'inventory.adjustments.create' : 'inventory.adjustments.edit'
    if (can(savePerm)) {
      actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
    }
  }
  if (isEditable && formDraft.isRestored) {
    actions.push({ id: 'discard_draft', label: 'Buang Draft', variant: 'neutral', onClick: handleDiscardDraft })
  }
  if (!isCreate) {
    if (steps.showApprove && can('inventory.adjustments.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => setApproveConfirmOpen(true) })
    }
    if (steps.showPost && can('inventory.adjustments.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => setPostConfirmOpen(true) })
    }
    if (['draft', 'approved', 'posted'].includes(adj?.status ?? '') && can('inventory.adjustments.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Penyesuaian Stok" breadcrumb={[{ label: 'Inventori' }, { label: 'Penyesuaian', path: '/inventory/adjustments' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Penyesuaian Stok' : 'Penyesuaian Stok'}
        documentNumber={adj?.number}
        status={status}
        readOnly={!isEditable}
        breadcrumb={[{ label: 'Inventori' }, { label: 'Penyesuaian', path: '/inventory/adjustments' }, { label: isCreate ? 'Buat Penyesuaian' : (adj?.number ?? '') }]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="stock_adjustment" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={adj?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          <FormSection title="Header">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal <span className="text-red-500">*</span></Label>
              <Input {...register('adjustment_date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.adjustment_date))} />
              <FieldError message={errors.adjustment_date?.message} />
              <TransactionDateNotice control={control} name="adjustment_date" enabled={isEditable} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Gudang Default</Label>
              <SearchableSelect cacheKey="warehouse" value={warehouseId ?? null} onChange={applyDefaultWarehouse} onSearch={gudangApi.search} placeholder="Pilih gudang..." disabled={!isEditable} error={errors.warehouse_id?.message} selectedOptions={adj?.warehouse ? [{ value: adj.warehouse.id, label: adj.warehouse.name }] : warehouseId && preloadedWarehouses.has(warehouseId) ? [preloadedWarehouses.get(warehouseId)!] : []} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Alasan</Label>
              <Input {...register('reason')} disabled={!isEditable} placeholder="Alasan penyesuaian..." className={cn('h-9 text-[13px]', fieldErrorClass(errors.reason))} />
              <FieldError message={errors.reason?.message} />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
          </FormSection>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
            <LineItemsTable
          errors={apiLineErrors}
              items={lines} columns={columns}
              onAdd={productPicker.openAppend}
              onRemove={(i) => { setLines((prev) => prev.filter((_, idx) => idx !== i)); setLineErrors((prev) => { const n: typeof prev = {}; Object.keys(prev).forEach((k) => { const ki = Number(k); if (ki !== i) n[ki > i ? ki - 1 : ki] = prev[ki] }); return n }) }}
              onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
              isReadOnly={!isEditable} addLabel="Tambah Item (pilih produk)"
            />
          </div>
        </div>
      </FormLayout>

      <ConfirmDialog
        isOpen={isApproveConfirmOpen}
        onClose={() => setApproveConfirmOpen(false)}
        onConfirm={() => { setApproveConfirmOpen(false); saveThenRun(() => void handleApprove(), canSaveFirst) }}
        title="Approve Penyesuaian"
        description={`Approve penyesuaian ${adj?.number ?? ''} untuk melanjutkan ke tahap posting.`}
        confirmLabel="Approve"
        isLoading={approve.isPending}
      />

      <ConfirmDialog
        isOpen={isPostConfirmOpen}
        onClose={() => setPostConfirmOpen(false)}
        onConfirm={() => { setPostConfirmOpen(false); saveThenRun(() => void handlePost(), canSaveFirst) }}
        title="Posting Penyesuaian"
        description={`Posting penyesuaian ${adj?.number ?? ''} akan memperbarui saldo stok secara permanen.`}
        confirmLabel="Post"
        isLoading={post.isPending}
      />

      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={adj?.number ?? ''} hasEffects={!['draft', 'approved'].includes(adj?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog isOpen={isVoidOpen} onClose={() => setVoidOpen(false)} onConfirm={(reason) => void handleVoid(reason)} documentNumber={adj?.number ?? ''} isLoading={voidAdj.isPending} />
      <ProductPickerDialog {...productPicker.dialogProps} />
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={adj ? stockAdjustmentPrint(adj) : null} />
    </>
  )
}
