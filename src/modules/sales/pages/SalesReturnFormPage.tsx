import { useEffect, useState } from 'react'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { ReturnSourceStart } from '@/components/shared/document/ReturnSourceStart'
import { ReturnRefundSection } from '@/components/shared/document/ReturnRefundSection'
import { salesReturnSources } from '../services/salesSourceApi'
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
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, toDateInputValue, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { useSalesReturn, useSalesReturnMutations } from '../hooks/useSalesReturnList'
import { salesReturnSchema, type SalesReturnFormValues } from '../schemas/salesReturnSchema'
import type { SalesReturnLine } from '../types/salesReturn.types'
import { salesReturnApi } from '../services/salesReturnApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { toLineProduct } from '@/modules/master-data/components/useProductLinePicker'
import { salesReturnPrint } from '../print/salesPrint'

/**
 * Baris retur. Produk, deskripsi, dan harga berasal dari faktur dan hanya ditampilkan; yang bisa diubah
 * hanya `quantity`. Nilai per unit (`unit_total`, `unit_discount`, `unit_tax`) dihitung dari baris yang
 * tersimpan supaya total di layar mengikuti jumlah yang diubah, sama seperti hitungan backend.
 */
interface EditableLine {
  sales_invoice_line_id: number | null
  delivery_order_line_id: number | null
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

function numeric(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function toEditableLines(source: SalesReturnLine[]): EditableLine[] {
  return source.map((l) => {
    const quantity = numeric(l.quantity)
    const perUnit = (value: unknown) => (quantity > 0 ? numeric(value) / quantity : 0)

    return {
      sales_invoice_line_id: l.sales_invoice_line_id ?? null,
      delivery_order_line_id: l.delivery_order_line_id ?? null,
      product: l.product_id ? toLineProduct(l.product, l.product_id) : null,
      description: l.description,
      quantity,
      unit_price: numeric(l.unit_price),
      unit_total: perUnit(l.line_total ?? l.subtotal),
      unit_discount: perUnit(l.discount_amount),
      unit_tax: perUnit(l.tax_amount),
    }
  })
}

export default function SalesReturnFormPage() {
  const { id } = useParams()
  // `/sales/returns/create` dan `/sales/returns/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <SalesReturnFormPageContent key={id ?? 'create'} />
}

function SalesReturnFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const location = useLocation()
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useSalesReturn(id ? Number(id) : undefined)
  const ret = data?.data
  const { update, approve, post, void: voidRet, remove, refund, voidRefund } = useSalesReturnMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { register, handleSubmit, control, getValues, setError, reset, formState: { errors, isSubmitting } } = useForm<SalesReturnFormValues>({
    resolver: zodResolver(salesReturnSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: salesReturnSources, targetLabel: 'Retur Penjualan', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/sales/returns/${newId}` })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah berefek dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)

  const status = (ret?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || ret?.status === 'draft' || editing
  const grandTotal = lines.reduce((s, l) => s + lineTotal(l), 0)
  const discountTotal = lines.reduce((s, l) => s + l.quantity * l.unit_discount, 0)
  const taxTotal = lines.reduce((s, l) => s + l.quantity * l.unit_tax, 0)
  // Dari total, bukan harga x jumlah: PPN bisa sudah ada di dalam harga (LPG 3 kg) atau di dalam nilai barang.
  const subtotal = grandTotal - taxTotal + discountTotal

  useEffect(() => {
    if (ret) {
      reset({
        date: toDateInputValue(ret.date),
        notes: ret.notes ?? '',
      })
      // Detail yang dimuat adalah sumber kebenaran untuk baris yang bisa diedit.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLines(toEditableLines(ret.lines))
    }
  }, [ret, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<SalesReturnFormValues, EditableLine[]>({
    draftKey: `sales.return.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines),
  })

  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<SalesReturnFormValues>({
    id,
    basePath: '/sales/returns',
    createLabel: 'Retur Penjualan Baru',
    sequenceQueryKey: ['sales', 'returns', 'adjacent'],
    fetchAdjacent: async (recordId) => (await salesReturnApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      // Retur baru selalu dibuat lewat pemilih dokumen sumber, jadi simpan hanya untuk retur yang sudah ada.
      if (creating) return
      await update.mutateAsync({
        id: Number(id),
        payload: {
          date: values.date,
          notes: values.notes ?? null,
          lines: lines.map((l) => ({ sales_invoice_line_id: l.sales_invoice_line_id, delivery_order_line_id: l.delivery_order_line_id, quantity: l.quantity })),
        },
      })
    },
    onSaved: () => {
      setEditing(false)
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: () => 'Retur berhasil diperbarui.',
    onError: (saveError) => {
      // Backend memvalidasi tanggal sebagai `return_date`, form memakai `date`.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { return_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan retur.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => {
    try {
      await approve.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Retur berhasil di-approve.')
    } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve retur.')) }
  }

  const handlePost = async () => {
    try {
      await post.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Retur berhasil diposting.')
    } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal memposting retur.')) }
  }

  const handleVoid = async (reason: string) => {
    await voidRet.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Retur berhasil di-void.')
    setVoidOpen(false)
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      toast.success('Retur penjualan berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/sales/returns')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus retur penjualan.')) }
  }

  const steps = usePostingSteps(ret?.status, editing)
  const canSaveFirst = isEditable && can('sales.returns.edit')
  const actions: DocumentActionButton[] = []
  if (!isCreate && ret && can('sales.returns.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(ret?.status, UNPOSTED_STATUSES)) {
    if (ret?.status !== 'draft' && !editing && can('sales.returns.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('sales.returns.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (!isCreate && isEditable && can('sales.returns.edit')) {
    actions.push({ id: 'save_draft', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (steps.showApprove && can('sales.returns.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => saveThenRun(() => void handleApprove(), canSaveFirst), isLoading: approve.isPending })
    }
    if (steps.showPost && can('sales.returns.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => saveThenRun(() => void handlePost(), canSaveFirst), isLoading: post.isPending })
    }
    if (ret?.status === 'posted' && can('sales.returns.delete')) {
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
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'unit_price',
      header: 'Harga Faktur',
      width: 120,
      align: 'right',
      render: ({ item }) => <div className="px-2 py-1 text-right text-[12px] tabular-nums text-[#475569]">{formatCurrency(item.unit_price)}</div>,
    },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Retur Penjualan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Retur', path: '/sales/returns' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  if (isCreate) {
    return (
      <FormLayout title="Buat Retur Penjualan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Retur', path: '/sales/returns' }, { label: 'Buat Retur' }]}>
        <ReturnSourceStart
          sourceName="faktur penjualan"
          sourceDocs={sourceDocs}
          emptyHint="Belum ada faktur penjualan yang sudah diposting dan masih punya barang yang bisa diretur. Posting fakturnya dulu."
        />
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title="Retur Penjualan"
        documentNumber={ret?.number}
        status={status}
        breadcrumb={[
          { label: 'Penjualan' },
          { label: 'Retur', path: '/sales/returns' },
          { label: isCreate ? 'Buat Retur' : (ret?.number ?? '') },
        ]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="sales_return" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={ret?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          {sourceDocs.inline}
          <FormSection title="Header">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pelanggan</Label>
              <p className="text-[13px] font-medium text-[#24323a]">{ret?.customer?.name ?? '-'}</p>
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Tanggal <span className="text-red-500">*</span>
              </Label>
              <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
              <FieldError message={errors.date?.message} />
              <TransactionDateNotice control={control} name="date" enabled={isEditable} />
            </div>

            {(ret?.sales_invoice_number || ret?.delivery_order_number) && (
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dokumen Sumber</Label>
                <p className="text-[13px] font-medium text-[#5c9ead]">
                  {ret.sales_invoice_number ?? ret.delivery_order_number}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
          </FormSection>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item Retur</p>
            <LineItemsTable
          errors={lineErrors}
              items={lines}
              columns={columns}
              onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
              onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
              getSubtotal={lineTotal}
              isReadOnly={!isEditable}
            />
            <FormSummary subtotal={subtotal} discountAmount={discountTotal} taxAmount={taxTotal} grandTotal={grandTotal} />
          </div>
          {ret?.status === 'posted' && (
            <ReturnRefundSection
              direction="out"
              refundable={Number(ret.refundable_amount ?? 0)}
              refunded={Number(ret.refunded_amount ?? 0)}
              refunds={ret.refunds ?? []}
              canRecord={can('sales.returns.approve')}
              canVoid={can('sales.returns.delete')}
              onRecord={async (input) => { await refund.mutateAsync({ id: Number(id), payload: input }) }}
              onVoid={async (refundId, reason) => { await voidRefund.mutateAsync({ id: Number(id), refundId, reason }) }}
            />
          )}
        </div>
      </FormLayout>

      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={ret?.number ?? ''} hasEffects={!['draft', 'approved'].includes(ret?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog
        isOpen={isVoidOpen}
        onClose={() => setVoidOpen(false)}
        onConfirm={(reason) => void handleVoid(reason)}
        documentNumber={ret?.number ?? ''}
        isLoading={voidRet.isPending}
      />
      {sourceDocs.element}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={ret ? salesReturnPrint(ret) : null} />
    </>
  )
}
