import { useEffect, useState } from 'react'
import { purchaseReturnApi } from '../services/purchaseReturnApi'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { FormSummary } from '@/components/shared/form/FormSummary'
import { DocumentTaxField } from '@/components/shared/document/DocumentTaxField'
import { useDocumentTax } from '@/components/shared/document/useDocumentTax'
import { documentTaxValues } from '@/lib/tax'
import type { IncludedTax } from '@/types/tax.types'
import { LineItemsTable, type LineItemColumn, FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { createdDocumentMessage } from '@/components/shared/document/createdDocumentMessage'
import { DocumentLockedBanner } from '@/components/shared/document/DocumentLockedBanner'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { useVendorBill, useVendorBillMutations } from '../hooks/useVendorBillList'
import { toVendorBillPayload } from '../services/vendorBillAdapter'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { vendorBillSources } from '../services/purchaseSourceApi'
import { vendorDepositApi } from '../services/vendorDepositApi'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { paymentTermsApi } from '@/modules/master-data/services/paymentTermsApi'
import { PendingAssetPurchases } from '@/modules/fixed-assets/components/PendingAssetPurchases'
import { fixedAssetCategoryApi } from '@/modules/fixed-assets/services/fixedAssetCategoryApi'
import { vendorBillSchema, validateVendorBillLines, type VendorBillFormValues, type VendorBillLineErrors } from '../schemas/vendorBillSchema'
import { vendorBillApi } from '../services/vendorBillApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation, FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { cn, fieldErrorClass, toDateInputValue, formatCurrency, todayInputValue } from '@/lib/utils'
import type { VendorBillLineClassification } from '../types/vendorBill.types'
import { applyApiValidationErrors, getApiErrorMessage, isApiNotFound, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { NotFoundPage, ServerErrorPage } from '@/modules/errors/ErrorPage'
import { useRecordTab } from '@/hooks/useRecordTab'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { VendorDepositAllocationDialog } from '../components/VendorDepositAllocationDialog'
import { UNPOSTED_STATUSES, useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { usePostingSteps } from '@/modules/settings/hooks/usePostingSteps'
import { TransactionDateNotice } from '@/components/shared/form/TransactionDateNotice'
import { JournalOriginNotice } from '@/modules/accounting/components/JournalOriginNotice'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { vendorBillPrint } from '../print/purchasePrint'

interface EditableLine {
  /** Baris yang sudah tersimpan; server memakainya untuk mempertahankan tautan ke dokumen asal. */
  id?: number
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  line_classification: VendorBillLineClassification
  fixed_asset_category_id: number | null
  fixed_asset_category?: { id: number; name: string; code: string } | null
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_percent: number
  included_tax?: IncludedTax | null
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, line_classification: 'inventory', fixed_asset_category_id: null, fixed_asset_category: null, description: '', quantity: 1, unit_price: 0, discount_percent: 0, tax_percent: 0 }

function lineBase(l: EditableLine) {
  return l.quantity * l.unit_price * (1 - l.discount_percent / 100)
}

export default function VendorBillFormPage() {
  const { id } = useParams()
  // `/purchase/bills/create` dan `/purchase/bills/:id` merender komponen yang sama, dan
  // React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya param
  // yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang sebelumnya
  // dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru setiap kali id
  // record (atau mode create) berubah. Source picker (PO/GR) di dalam mode create adalah
  // state lokal non-URL, jadi tidak perlu ikut menjadi bagian key ini.
  return <VendorBillFormPageContent key={id ?? 'create'} />
}

function VendorBillFormPageContent() {
  const { closeRecordTab } = useRecordTab()
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading, isError, error } = useVendorBill(id ? Number(id) : undefined)
  const bill = data?.data
  const { create, update, approve, post, void: voidBill, remove } = useVendorBillMutations()
  const { canChange } = useTransactionEditMode()

  const { control, getValues, register, handleSubmit, setValue, reset, setError, formState: { errors, isSubmitting } } = useForm<VendorBillFormValues>({
    resolver: zodResolver(vendorBillSchema),
    defaultValues: { date: todayInputValue(), applied_vendor_deposit_amount: 0 },
  })
  const vendorId = useWatch({ control, name: 'vendor_id' })
  const paymentTermId = useWatch({ control, name: 'payment_term_id' })
  const appliedVendorDepositAmount = useWatch({ control, name: 'applied_vendor_deposit_amount' })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: vendorBillSources, targetLabel: 'Faktur Pembelian', partyId: vendorId ?? null, partyLabel: 'pemasok', createPath: '/purchase/bills/create', targetPath: (newId) => `/purchase/bills/${newId}` })
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, applyProduct: (product, line) => ({ ...line, unit_price: product.purchase_price ?? 0 }) })
  const [lineErrors, setLineErrors] = useState<VendorBillLineErrors>({})
  // Terpisah dari `lineErrors` di atas: yang itu hasil validasi sisi klien dan
  // dirender per-sel, sedangkan ini error baris dari backend (lines.0.quantity)
  // yang ditandai oleh LineItemsTable.
  const [apiLineErrors, setApiLineErrors] = useState<LineItemErrorMap>({})
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: tagihan approved/posted dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'approve' | 'post' | null>(null)
  const [depositOpen, setDepositOpen] = useState(false)

  const depositVendorId = bill?.vendor_id ?? vendorId ?? null
  const { data: depositSummary, isLoading: isDepositSummaryLoading } = useQuery({
    queryKey: ['purchase', 'vendor-deposits', 'available', depositVendorId, bill?.purchase_order_id ?? null, bill?.id ?? null],
    queryFn: () => vendorDepositApi.available({ vendor_id: Number(depositVendorId), purchase_order_id: bill?.purchase_order_id ?? null, vendor_bill_id: bill?.id ?? null }),
    enabled: depositVendorId != null,
  })

  const status = (bill?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || bill?.status === 'draft' || editing
  const hasPostedAsset = ['posted', 'partially_paid', 'paid'].includes(bill?.status ?? '') && (bill?.lines ?? []).some((line) => line.line_classification === 'fixed_asset')
  const hasPaidDependences = ['partially_paid', 'paid'].includes(bill?.status ?? '')

  const subtotal = lines.reduce((s, l) => s + lineBase(l), 0)
  const tax = useDocumentTax({
    kind: 'purchase',
    lines,
    lineBase: lineBase,
    date: useWatch({ control, name: 'date' }),
    isTaxable: useWatch({ control, name: 'is_taxable' }),
    isTaxIncluded: useWatch({ control, name: 'tax_included' }),
    contactId: vendorId,
    isEditable,
  })

  useEffect(() => {
    if (bill) {
      reset({
        bill_number: bill.number,
        vendor_invoice_number: bill.vendor_invoice_number ?? '',
        vendor_id: bill.vendor_id,
        date: toDateInputValue(bill.date),
        due_date: toDateInputValue(bill.due_date),
        payment_term_id: bill.payment_term_id,
        applied_vendor_deposit_amount: bill.applied_vendor_deposit_amount ?? 0,
        notes: bill.notes ?? '', ...documentTaxValues(bill),
      })
      const timer = window.setTimeout(() => {
        setLines(bill.lines.map((l) => ({
          id: l.id,
          product_id: l.product_id,
          product: l.product ?? null,
          line_classification: l.line_classification ?? 'inventory',
          fixed_asset_category_id: l.fixed_asset_category_id ?? null,
          fixed_asset_category: l.fixed_asset_category ?? null,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent,
          tax_percent: l.tax_percent, included_tax: l.included_tax,
        })))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [bill, reset])

  const formDraft = usePersistentFormDraft<VendorBillFormValues, EditableLine[]>({
    draftKey: `purchase.bill.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [{ ...DEFAULT_LINE }]),
    enabled: isEditable,
  })

  const handleDiscardDraft = () => {
    if (bill) {
      reset({
        bill_number: bill.number,
        vendor_invoice_number: bill.vendor_invoice_number ?? '',
        vendor_id: bill.vendor_id,
        date: toDateInputValue(bill.date),
        due_date: toDateInputValue(bill.due_date),
        payment_term_id: bill.payment_term_id,
        applied_vendor_deposit_amount: bill.applied_vendor_deposit_amount ?? 0,
        notes: bill.notes ?? '', ...documentTaxValues(bill),
      })
      setLines(bill.lines.map((l) => ({
        id: l.id,
        product_id: l.product_id,
        product: l.product ?? null,
        line_classification: l.line_classification ?? 'inventory',
        fixed_asset_category_id: l.fixed_asset_category_id ?? null,
        fixed_asset_category: l.fixed_asset_category ?? null,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unit_price,
        discount_percent: l.discount_percent,
        tax_percent: l.tax_percent, included_tax: l.included_tax,
      })))
    } else {
      reset({ date: todayInputValue(), applied_vendor_deposit_amount: 0 })
      setLines([{ ...DEFAULT_LINE }])
    }
    formDraft.discardDraft()
    formDraft.clearDraft()
    toast.success('Draft lokal dibuang.')
  }

  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<VendorBillFormValues>({
    id,
    basePath: '/purchase/bills',
    createLabel: 'Faktur Pembelian Baru',
    sequenceQueryKey: ['purchase', 'bills', 'adjacent'],
    fetchAdjacent: async (recordId) => (await vendorBillApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      // Validasi baris milik form ini jalan sebelum request; melemparnya sebagai
      // FormValidationAbort menghentikan simpan sekaligus navigasi.
      if (lines.length === 0) {
        toast.error('Tambahkan minimal satu item.')
        throw new FormValidationAbort()
      }
      const lineValidation = validateVendorBillLines(lines)
      if (Object.keys(lineValidation).length > 0) {
        setLineErrors(lineValidation)
        toast.error('Periksa item: ada baris yang belum valid.')
        throw new FormValidationAbort()
      }
      setLineErrors({})

      const taxed = tax.toPayload()
      const payload = toVendorBillPayload({ ...values, is_taxable: taxed.is_taxable, tax_included: taxed.tax_included }, taxed.lines)
      if (creating) await create.mutateAsync(payload)
      else await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      formDraft.clearDraft()
      setApiLineErrors({})
      setEditing(false)
    },
    successMessage: (creating) => (creating ? 'Faktur pembelian berhasil dibuat.' : 'Faktur pembelian berhasil diperbarui.'),
    onError: (saveError) => {
      setApiLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { bill_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan faktur pembelian.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => { try { await approve.mutateAsync(Number(id)); formDraft.clearDraft(); toast.success('Faktur Pembelian di-approve.') } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve faktur pembelian.')) } finally { setConfirmAction(null) } }
  const handlePost = async () => { try { await post.mutateAsync(Number(id)); formDraft.clearDraft(); toast.success('Faktur Pembelian berhasil diposting.') } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal posting faktur pembelian.')) } finally { setConfirmAction(null) } }
  const handleVoid = async (reason: string) => {
    try {
      await voidBill.mutateAsync({ id: Number(id), reason })
      formDraft.clearDraft()
      toast.success('Faktur Pembelian berhasil di-void.')
      setVoidOpen(false)
    } catch (voidError) {
      toast.error(getApiErrorMessage(voidError, 'Gagal void faktur pembelian.'))
    }
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      formDraft.clearDraft()
      toast.success('Faktur pembelian berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/purchase/bills')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus faktur pembelian.')) }
  }

  const { openRecordTab: openFollowUpTab } = useRecordTab()
  const handleCreateReturn = async () => {
    try {
      const res = await purchaseReturnApi.createFromBill(Number(id))
      const created = res.data as unknown as { id: number; status?: string; number?: string; return_number?: string; invoice_number?: string }
      toast.success(createdDocumentMessage('Retur Pembelian', created.status))
      openFollowUpTab({ label: created.number ?? created.return_number ?? created.invoice_number ?? 'Retur Pembelian', path: `/purchase/returns/${created.id}` })
    } catch (followUpError) { toast.error(getApiErrorMessage(followUpError, 'Gagal membuat retur pembelian.')) }
  }
  const steps = usePostingSteps(bill?.status, editing)
  const canSaveFirst = isEditable && can('purchase.bills.edit')
  const actions: DocumentActionButton[] = []
  if (isCreate && sourceDocs.available) actions.push({ id: 'from_source', label: 'Ambil dari Dokumen', variant: 'neutral', onClick: sourceDocs.open })
  // Uang muka pemasok yang masih bersisa bisa dipakai untuk tagihan yang sudah diposting dan belum lunas.
  const canUseDeposit = !isCreate && !!bill && ['posted', 'partially_paid'].includes(bill.status) && Number(bill.balance_due) > 0 && can('purchase.deposits.approve')
  if (canUseDeposit && Number(depositSummary?.data.unapplied_total ?? 0) > 0) {
    actions.push({ id: 'use_deposit', label: 'Pakai Uang Muka', variant: 'secondary', onClick: () => setDepositOpen(true) })
  }
  if (!isCreate && ['posted', 'partially_paid', 'paid'].includes(bill?.status ?? '') && can('purchase.returns.create')) {
    actions.push({ id: 'create_return', label: 'Buat Retur', variant: 'secondary', onClick: () => void handleCreateReturn() })
  }
  if (!isCreate && bill && can('purchase.bills.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  const canSaveBill = isCreate ? can('purchase.bills.create') : can('purchase.bills.edit')

  if (isEditable && canSaveBill) {
    actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (isEditable && formDraft.isRestored) {
    actions.push({ id: 'discard_draft', label: 'Buang Draft', variant: 'neutral', onClick: handleDiscardDraft })
  }
  if (!isCreate && !hasPaidDependences && canChange(bill?.status, UNPOSTED_STATUSES)) {
    if (bill?.status !== 'draft' && !editing && can('purchase.bills.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('purchase.bills.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (!isCreate) {
    if (steps.showApprove && can('purchase.bills.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => setConfirmAction('approve'), isLoading: approve.isPending })
    }
    if (steps.showPost && can('purchase.bills.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => setConfirmAction('post'), isLoading: post.isPending })
    }
    if (bill?.status === 'posted' && !hasPaidDependences && can('purchase.bills.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'line_classification', header: 'Tipe', width: 110,
      render: ({ item, isReadOnly, onUpdate }) => (
        <div className="flex gap-1">
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => {
              onUpdate('line_classification', 'inventory')
              onUpdate('fixed_asset_category_id', null)
            }}
            className={`h-7 rounded px-2 text-[11px] font-medium transition-colors ${item.line_classification === 'inventory' ? 'bg-[#5c9ead] text-white' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]'} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Inventori
          </button>
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => onUpdate('line_classification', 'fixed_asset')}
            className={`h-7 rounded px-2 text-[11px] font-medium transition-colors ${item.line_classification === 'fixed_asset' ? 'bg-[#f59e0b] text-white' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]'} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Aset
          </button>
        </div>
      ),
    },
    {
      id: 'product', header: 'Produk / Kategori Aset', width: 200,
      render: ({ item, index, isReadOnly, onUpdate }) =>
        item.line_classification === 'fixed_asset' ? (
          <SearchableSelect cacheKey="fa-category"
          flush
            value={item.fixed_asset_category_id}
            onChange={(v) => onUpdate('fixed_asset_category_id', v)}
            onSearch={fixedAssetCategoryApi.search}
            placeholder="Pilih kategori aset..."
            disabled={isReadOnly}
            size="sm"
            selectedOptions={item.fixed_asset_category ? [{ value: item.fixed_asset_category.id, label: item.fixed_asset_category.name, sublabel: item.fixed_asset_category.code }] : []}
            error={lineErrors[index]?.product}
          />
        ) : (
          <ProductPickCell product={item.product} disabled={isReadOnly} onClick={() => productPicker.openAt(index)} error={lineErrors[index]?.product} />
        ),
    },
    { id: 'description', header: 'Deskripsi', width: 150, render: ({ item, index, isReadOnly, onUpdate }) => (
      <div>
        <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Deskripsi..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} />
        {lineErrors[index]?.description && <p className="mt-0.5 text-[10px] text-red-500">{lineErrors[index]?.description}</p>}
      </div>
    ) },
    { id: 'quantity', header: 'Qty', width: 70, align: 'right', render: ({ item, index, isReadOnly, onUpdate }) => (
      <div>
        <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
        {lineErrors[index]?.quantity && <p className="mt-0.5 text-[10px] text-red-500">{lineErrors[index]?.quantity}</p>}
      </div>
    ) },
    { id: 'unit_price', header: 'Harga', width: 110, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.unit_price} onChange={(v) => onUpdate('unit_price', v)} disabled={isReadOnly} decimals={2} ariaLabel="unit_price" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
    { id: 'discount', header: 'Dis%', width: 65, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.discount_percent} onChange={(v) => onUpdate('discount_percent', v)} disabled={isReadOnly} decimals={2} ariaLabel="discount_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
    { id: 'tax', header: 'Pajak%', width: 65, align: 'right', render: ({ item, isReadOnly, onUpdate }) => <AmountInput value={item.tax_percent} onChange={(v) => onUpdate('tax_percent', v)} disabled={isReadOnly || tax.isAuto} decimals={2} ariaLabel="tax_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} /> },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Faktur Pembelian" breadcrumb={[{ label: 'Pembelian' }, { label: 'Faktur Pembelian', path: '/purchase/bills' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  if (bill?.from_journal) return <JournalOriginNotice kind="Utang" number={bill.number} origin={bill} />

  if (!isCreate && isError && isApiNotFound(error)) {
    return <NotFoundPage />
  }

  if (!isCreate && isError) {
    return <ServerErrorPage />
  }

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Faktur Pembelian' : 'Faktur Pembelian'}
        documentNumber={bill?.number}
        status={status}
        readOnly={!isEditable}
        breadcrumb={[{ label: 'Pembelian' }, { label: 'Faktur Pembelian', path: '/purchase/bills' }, { label: isCreate ? 'Buat Faktur Pembelian' : (bill?.number ?? '') }]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="vendor_bill" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={bill?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          {hasPaidDependences && (
            <DocumentLockedBanner
              dependences={[{ type: 'Pembayaran', number: 'Lihat pembayaran terkait', status: 'posted', path: `/purchase/payments?bill_id=${id}` }]}
            />
          )}
          <>
          {hasPostedAsset && <PendingAssetPurchases billId={Number(id)} />}
          {sourceDocs.inline}
          <FormSection title="Header">
            <div className="flex flex-col gap-1">
              <Label htmlFor="bill_number" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">No. Faktur</Label>
              <Input {...register('bill_number')} id="bill_number" disabled={!isEditable} placeholder="Otomatis (kosongkan)" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.bill_number))} />
              <FieldError message={errors.bill_number?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="vendor_invoice_number" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">No. Faktur Pemasok</Label>
              <Input {...register('vendor_invoice_number')} id="vendor_invoice_number" disabled={!isEditable} placeholder="Sesuai faktur dari pemasok" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.vendor_invoice_number))} />
              <FieldError message={errors.vendor_invoice_number?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemasok <span className="text-red-500">*</span></Label>
              <SearchableSelect cacheKey="contact" value={vendorId ?? null} onChange={(v) => setValue('vendor_id', v as number)} onSearch={(q) => kontakApi.search(q, 'supplier')} placeholder="Pilih pemasok..." disabled={!isEditable} error={errors.vendor_id?.message} selectedOptions={bill?.vendor ? [{ value: bill.vendor.id, label: bill.vendor.name }] : []} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="date" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal <span className="text-red-500">*</span></Label>
              <Input {...register('date')} id="date" type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
              <FieldError message={errors.date?.message} />
              <TransactionDateNotice control={control} name="date" enabled={isEditable} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="due_date" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jatuh Tempo</Label>
              <Input {...register('due_date')} id="due_date" type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.due_date))} />
              <FieldError message={errors.due_date?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Syarat Pembayaran</Label>
              <SearchableSelect cacheKey="payment-term" value={paymentTermId ?? null} onChange={(v) => setValue('payment_term_id', v)} onSearch={paymentTermsApi.search} placeholder="Pilih syarat pembayaran..." disabled={!isEditable} error={errors.payment_term_id?.message} selectedOptions={bill?.payment_term ? [{ value: bill.payment_term.id, label: bill.payment_term.name }] : []} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="applied_vendor_deposit_amount" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Uang Muka Pemasok Terpakai</Label>
              <Input {...register('applied_vendor_deposit_amount', { valueAsNumber: true })} id="applied_vendor_deposit_amount" type="number" min={0} disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.applied_vendor_deposit_amount))} />
              <FieldError message={errors.applied_vendor_deposit_amount?.message} />
            </div>
            {(bill?.purchase_order_number || bill?.goods_receipt_number) && (
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dokumen Sumber</Label>
                <p className="text-[13px] text-[#5c9ead]">{bill.purchase_order_number ?? bill.goods_receipt_number}</p>
              </div>
            )}
            <DocumentTaxField
              tax={tax}
              partyLabel="pemasok"
              disabled={!isEditable}
              onTaxableChange={(value) => setValue('is_taxable', value, { shouldDirty: true })}
              onTaxIncludedChange={(value) => setValue('tax_included', value, { shouldDirty: true })}
            />

            <div className="flex flex-col gap-1 md:col-span-2">
              <Label htmlFor="notes" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} id="notes" disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
            <div className="md:col-span-2 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-3 text-[12px] text-[#334155]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#24323a]">Uang muka pemasok tersedia</p>
                  <p className="text-[#64748b]">{isDepositSummaryLoading ? 'Memuat summary...' : `Total belum terpakai: ${formatCurrency(depositSummary?.data.unapplied_total ?? 0)}${appliedVendorDepositAmount ? ` · Dipakai: ${formatCurrency(appliedVendorDepositAmount)}` : ''}`}</p>
                </div>
                {depositSummary?.data.deposits?.length ? <span className="rounded-full bg-white px-2 py-1 text-[11px] font-medium text-[#64748b]">{depositSummary.data.deposits.length} deposit</span> : null}
              </div>
              {depositSummary?.data.deposits?.length ? (
                <div className="mt-3 max-h-40 overflow-auto rounded border border-[#e2e8f0] bg-white">
                  <table className="w-full text-[12px]">
                    <thead className="bg-[#f8fafc] text-[#64748b]">
                      <tr>
                        <th className="px-2 py-1 text-left font-semibold">Nomor</th>
                        <th className="px-2 py-1 text-right font-semibold">Sisa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {depositSummary.data.deposits.map((deposit) => (
                        <tr key={deposit.id} className="border-t border-[#eef2f7]">
                          <td className="px-2 py-1">{deposit.deposit_number}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatCurrency(deposit.remaining_amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 text-[#94a3b8]">Belum ada uang muka pemasok yang dapat diaplikasikan.</p>
              )}
            </div>
          </FormSection>
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
            <LineItemsTable
          errors={apiLineErrors}
              items={tax.lines} columns={columns}
              onAdd={productPicker.openAppend}
              onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
              onUpdate={(i, field, value) => {
                setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))
                setLineErrors((prev) => {
                  if (!prev[i]) return prev
                  const next = { ...prev }
                  delete next[i]
                  return next
                })
              }}
              getSubtotal={lineBase} isReadOnly={!isEditable} addLabel="Tambah Item"
              secondaryAdd={{
                label: 'Tambah Aset',
                // Baris kosong bawaan form diganti, bukan disisakan di atas baris aset.
                onAdd: () => setLines((prev) => [...prev.filter((l) => l.product_id || l.description || l.unit_price), { ...DEFAULT_LINE, line_classification: 'fixed_asset' }]),
              }}
            />
            <FormSummary subtotal={subtotal} taxAmount={tax.taxAmount} includedTaxAmount={tax.includedTaxAmount} isTaxIncluded={tax.isTaxIncluded} dppAmount={tax.dppAmount} grandTotal={subtotal + tax.taxAmount} paidAmount={bill?.paid_amount} settlementDiscountAmount={Number(bill?.settlement_discount_amount ?? 0)} balanceDue={bill?.balance_due} />
          </div>
          </>
        </div>
      <ProductPickerDialog {...productPicker.dialogProps} />
      </FormLayout>
      {bill && (
        <VendorDepositAllocationDialog
          mode="bill"
          open={depositOpen}
          onClose={() => setDepositOpen(false)}
          bill={{ id: bill.id, number: bill.number, date: bill.date, vendor_id: bill.vendor_id, balance_due: Number(bill.balance_due), purchase_order_id: bill.purchase_order_id ?? null }}
        />
      )}
      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={bill?.number ?? ''} hasEffects={bill?.status !== 'draft' && bill?.status !== 'approved'} isLoading={remove.isPending} />
      <VoidConfirmDialog isOpen={isVoidOpen} onClose={() => setVoidOpen(false)} onConfirm={(reason) => void handleVoid(reason)} documentNumber={bill?.number ?? ''} isLoading={voidBill.isPending} />
      <ConfirmDialog
        isOpen={confirmAction === 'approve'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => { setConfirmAction(null); saveThenRun(() => void handleApprove(), canSaveFirst) }}
        title="Approve Faktur Pembelian"
        description={<>Setujui faktur pembelian {bill?.number ?? ''}? Setelah ini faktur siap diposting. Kalau diedit lagi, faktur kembali ke draf.</>}
        confirmLabel="Approve"
        loadingLabel="Memproses..."
        isLoading={approve.isPending}
      />
      <ConfirmDialog
        isOpen={confirmAction === 'post'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => { setConfirmAction(null); saveThenRun(() => void handlePost(), canSaveFirst) }}
        title="Posting Faktur Pembelian"
        description={<>Posting faktur pembelian {bill?.number ?? ''}? Jurnal Utang Usaha (AP) akan dibuat dan saldo utang pemasok bertambah. Pembatalan hanya bisa lewat void.</>}
        confirmLabel="Post"
        loadingLabel="Memposting..."
        isLoading={post.isPending}
      />
      {sourceDocs.element}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={bill ? vendorBillPrint(bill) : null} />
    </>
  )
}
