import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DepositAllocationDialog } from '../components/DepositAllocationDialog'
import { customerDepositApi } from '../services/customerDepositApi'
import { salesReturnApi } from '../services/salesReturnApi'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { createdDocumentMessage } from '@/components/shared/document/createdDocumentMessage'
import { salesInvoiceSources } from '../services/salesSourceApi'
import { useParams, useLocation } from 'react-router-dom'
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
import { DocumentLockedBanner } from '@/components/shared/document/DocumentLockedBanner'
import { useDuplicateReferenceConfirm } from '@/components/shared/document/useDuplicateReferenceConfirm'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { UNPOSTED_STATUSES, useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { usePostingSteps } from '@/modules/settings/hooks/usePostingSteps'
import { TransactionDateNotice } from '@/components/shared/form/TransactionDateNotice'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { useSalesInvoice, useSalesInvoiceMutations } from '../hooks/useSalesInvoiceList'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import type { Produk } from '@/modules/master-data/types/produk.types'
import { paymentTermsApi } from '@/modules/master-data/services/paymentTermsApi'
import { salesInvoiceSchema, type SalesInvoiceFormValues } from '../schemas/salesInvoiceSchema'
import { salesInvoiceApi } from '../services/salesInvoiceApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import { useRecordTab } from '@/hooks/useRecordTab'
import type { DocumentStatus } from '@/types/common.types'
import { cn, fieldErrorClass, toDateInputValue, todayInputValue } from '@/lib/utils'
import { JournalOriginNotice } from '@/modules/accounting/components/JournalOriginNotice'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { salesInvoicePrint } from '../print/salesPrint'

interface EditableLine {
  /** Baris yang sudah tersimpan; server memakainya untuk mempertahankan tautan ke dokumen asal. */
  id?: number
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_percent: number
  included_tax?: IncludedTax | null
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, description: '', quantity: 1, unit_price: 0, discount_percent: 0, tax_percent: 0 }

function lineBase(l: EditableLine) {
  return l.quantity * l.unit_price * (1 - l.discount_percent / 100)
}


export default function SalesInvoiceFormPage() {
  const { id } = useParams()
  // `/sales/invoices/create` dan `/sales/invoices/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah. `usePersistentFormDraft` di bawah
  // sudah dikunci per `id` lewat draftKey-nya sendiri, jadi mount baru tetap memuat ulang
  // draft yang tersimpan dengan benar.
  return <SalesInvoiceFormPageContent key={id ?? 'create'} />
}

function SalesInvoiceFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const location = useLocation()
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)
  const { closeRecordTab } = useRecordTab()

  const { data, isLoading } = useSalesInvoice(id ? Number(id) : undefined)
  const invoice = data?.data
  const { create, update, approve, post, void: voidInv, remove } = useSalesInvoiceMutations()
  const { canChange } = useTransactionEditMode()

  const { control, getValues, register, handleSubmit, setValue, setError, reset, formState: { errors, isSubmitting } } = useForm<SalesInvoiceFormValues>({
    resolver: zodResolver(salesInvoiceSchema),
    defaultValues: { date: todayInputValue() },
  })
  const customerId = useWatch({ control, name: 'customer_id' })
  const paymentTermId = useWatch({ control, name: 'payment_term_id' })
  const untaxedReason = useWatch({ control, name: 'untaxed_reason' })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: salesInvoiceSources, targetLabel: 'Faktur Penjualan', partyId: customerId ?? null, partyLabel: 'pelanggan', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/sales/invoices/${newId}` })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  // Indeks baris yang membuka dialog pilih produk, 'append' dari tombol tambah, null = tertutup.
  const [pickerTarget, setPickerTarget] = useState<number | 'append' | null>(null)
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah approved/posted dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)

  const status = (invoice?.status ?? 'draft') as DocumentStatus
  // Uang muka pelanggan yang masih bersisa bisa dipakai untuk faktur yang sudah diposting dan belum lunas.
  const [depositOpen, setDepositOpen] = useState(false)
  const canUseDeposit = !isCreate && !!invoice && ['posted', 'partially_paid'].includes(invoice.status) && Number(invoice.balance_due) > 0 && can('sales.deposits.approve')
  const { data: availableDeposits } = useQuery({
    queryKey: ['sales', 'customer-deposits', 'available', invoice?.customer_id, invoice?.id],
    queryFn: () => customerDepositApi.listAvailable(invoice!.customer_id, invoice!.id),
    enabled: canUseDeposit,
  })
  const hasAvailableDeposit = Number(availableDeposits?.data.unapplied_total ?? 0) > 0
  const isEditable = isCreate || invoice?.status === 'draft' || editing
  const hasPostedDependences = ['partially_paid', 'paid'].includes(invoice?.status ?? '')
  const canEditNow = !isCreate && !hasPostedDependences && canChange(invoice?.status, UNPOSTED_STATUSES) && invoice?.status !== 'draft'

  const subtotal = lines.reduce((s, l) => s + lineBase(l), 0)
  const tax = useDocumentTax({
    kind: 'sales',
    lines,
    lineBase: lineBase,
    date: useWatch({ control, name: 'date' }),
    isTaxable: useWatch({ control, name: 'is_taxable' }),
    isTaxIncluded: useWatch({ control, name: 'tax_included' }),
    contactId: customerId,
    isEditable,
    followCompany: isCreate,
  })

  useEffect(() => {
    if (invoice) {
      reset({
        invoice_number: invoice.number,
        customer_id: invoice.customer_id,
        date: toDateInputValue(invoice.date),
        due_date: toDateInputValue(invoice.due_date),
        payment_term_id: invoice.payment_term_id,
        external_reference: invoice.external_reference ?? '', notes: invoice.notes ?? '', ...documentTaxValues(invoice), untaxed_reason: invoice.untaxed_reason ?? '',
      })
      const timer = window.setTimeout(() => {
        setLines(invoice.lines.map((l) => ({
          id: l.id,
          product_id: l.product_id,
          product: l.product,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent,
          tax_percent: l.tax_percent, included_tax: l.included_tax,
        })))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [invoice, reset])

  const formDraft = usePersistentFormDraft<SalesInvoiceFormValues, EditableLine[]>({
    draftKey: `sales.invoice.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [{ ...DEFAULT_LINE }]),
    enabled: isEditable,
  })

  const handleDiscardDraft = () => {
    if (invoice) {
      reset({
        invoice_number: invoice.number,
        customer_id: invoice.customer_id,
        date: toDateInputValue(invoice.date),
        due_date: toDateInputValue(invoice.due_date),
        payment_term_id: invoice.payment_term_id,
        external_reference: invoice.external_reference ?? '', notes: invoice.notes ?? '', ...documentTaxValues(invoice), untaxed_reason: invoice.untaxed_reason ?? '',
      })
      setLines(invoice.lines.map((l) => ({
        id: l.id,
        product_id: l.product_id,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unit_price,
        discount_percent: l.discount_percent,
        tax_percent: l.tax_percent, included_tax: l.included_tax,
      })))
    } else {
      reset({ date: todayInputValue() })
      setLines([{ ...DEFAULT_LINE }])
    }
    formDraft.discardDraft()
    formDraft.clearDraft()
    toast.success('Draft lokal dibuang.')
  }

  const duplicateReference = useDuplicateReferenceConfirm()
  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<SalesInvoiceFormValues>({
    id,
    basePath: '/sales/invoices',
    createLabel: 'Faktur Penjualan Baru',
    sequenceQueryKey: ['sales', 'invoices', 'adjacent'],
    fetchAdjacent: async (recordId) => (await salesInvoiceApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const payload = { ...values, ...tax.toPayload() }
      await duplicateReference.submit((confirmation) => creating
        ? create.mutateAsync({ ...payload, ...confirmation })
        : update.mutateAsync({ id: Number(id), payload: { ...payload, ...confirmation } }))
    },
    onSaved: () => {
      formDraft.clearDraft()
      setLineErrors({})
      setEditing(false)
    },
    successMessage: (creating) => (creating ? 'Faktur Penjualan berhasil dibuat.' : 'Faktur Penjualan berhasil diperbarui.'),
    onError: (saveError) => {
      // Backend memvalidasi tanggal sebagai `invoice_date`, form memakai `date`.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { invoice_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan Faktur Penjualan.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => {
    try {
      await approve.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Faktur Penjualan berhasil di-approve.')
    } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve faktur penjualan.')) }
  }

  const handlePost = async () => {
    try {
      await post.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Faktur Penjualan berhasil diposting.')
    } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal memposting faktur penjualan.')) }
  }

  const handleVoid = async (reason: string) => {
    await voidInv.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Faktur Penjualan berhasil di-void.')
    setVoidOpen(false)
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      formDraft.clearDraft()
      toast.success('Faktur Penjualan berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/sales/invoices')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus faktur penjualan.')) }
  }

  const { openRecordTab: openFollowUpTab } = useRecordTab()
  const handleCreateReturn = async () => {
    try {
      const res = await salesReturnApi.createFromInvoice(Number(id))
      const created = res.data as unknown as { id: number; status?: string; number?: string; return_number?: string; invoice_number?: string }
      toast.success(createdDocumentMessage('Retur Penjualan', created.status))
      openFollowUpTab({ label: created.number ?? created.return_number ?? created.invoice_number ?? 'Retur Penjualan', path: `/sales/returns/${created.id}` })
    } catch (followUpError) { toast.error(getApiErrorMessage(followUpError, 'Gagal membuat retur penjualan.')) }
  }
  const steps = usePostingSteps(invoice?.status, editing)
  const canSaveFirst = isEditable && can('sales.invoices.edit')
  const actions: DocumentActionButton[] = []
  if (canUseDeposit && hasAvailableDeposit) {
    actions.push({ id: 'use_deposit', label: 'Pakai Uang Muka', variant: 'secondary', onClick: () => setDepositOpen(true) })
  }
  if (isCreate && sourceDocs.available) actions.push({ id: 'from_source', label: 'Ambil dari Dokumen', variant: 'neutral', onClick: sourceDocs.open })
  if (!isCreate && ['posted', 'partially_paid', 'paid'].includes(invoice?.status ?? '') && can('sales.returns.create')) {
    actions.push({ id: 'create_return', label: 'Buat Retur', variant: 'secondary', onClick: () => void handleCreateReturn() })
  }
  if (!isCreate && invoice && can('sales.invoices.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (canEditNow && !editing && can('sales.invoices.edit')) {
    actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (!isCreate && canChange(invoice?.status, UNPOSTED_STATUSES) && !hasPostedDependences) {
    if (can('sales.invoices.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (isEditable && can(isCreate ? 'sales.invoices.create' : 'sales.invoices.edit')) {
    actions.push({ id: 'save_draft', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (isEditable && formDraft.isRestored) {
    actions.push({ id: 'discard_draft', label: 'Buang Draft', variant: 'neutral', onClick: handleDiscardDraft })
  }
  if (!isCreate) {
    if (steps.showApprove && can('sales.invoices.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => saveThenRun(() => void handleApprove(), canSaveFirst), isLoading: approve.isPending })
    }
    if (steps.showPost && can('sales.invoices.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => saveThenRun(() => void handlePost(), canSaveFirst), isLoading: post.isPending })
    }
    if (invoice?.status === 'posted' && !hasPostedDependences && can('sales.invoices.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  // N produk terpilih jadi N baris: produk pertama mengisi baris pemicu (atau baris
  // kosong terakhir bila dari tombol tambah), sisanya jadi baris baru di bawahnya.
  const handlePickProducts = (products: Produk[]) => {
    if (products.length === 0 || pickerTarget === null) return
    const toLine = (product: Produk, base: EditableLine): EditableLine => ({
      ...base,
      product_id: product.id,
      product: { id: product.id, code: product.product_code ?? '', name: product.product_name },
      description: product.product_name,
      unit_price: product.selling_price ?? 0,
    })

    setLines((prev) => {
      const newLines = products.map((product) => toLine(product, { ...DEFAULT_LINE }))
      if (pickerTarget === 'append') {
        const last = prev[prev.length - 1]
        const lastIsEmpty = last !== undefined && last.product_id === null && !last.description.trim()
        return lastIsEmpty ? [...prev.slice(0, -1), ...newLines] : [...prev, ...newLines]
      }
      // Baris pemicu mempertahankan qty/diskon/pajak yang sudah diketik user.
      const [first, ...rest] = products
      const next = [...prev]
      next[pickerTarget] = toLine(first, prev[pickerTarget])
      next.splice(pickerTarget + 1, 0, ...rest.map((product) => toLine(product, { ...DEFAULT_LINE })))
      return next
    })
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'product',
      header: 'Produk',
      width: 180,
      render: ({ item, index, isReadOnly }) => (
        // Sel produk membuka dialog multi-pilih, bukan dropdown sempit selebar sel.
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() => setPickerTarget(index)}
          className={cn(
            'flex h-8 w-full items-center truncate px-2 text-left text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5c9ead]/40 disabled:cursor-not-allowed',
            item.product ? 'text-[#24323a]' : 'text-[#94a3b8]',
          )}
        >
          {item.product ? `${item.product.code ? `${item.product.code} - ` : ''}${item.product.name}` : 'Pilih produk...'}
        </button>
      ),
    },
    {
      id: 'description',
      header: 'Deskripsi',
      width: 160,
      render: ({ item, isReadOnly, onUpdate }) => (
        <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Deskripsi..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} />
      ),
    },
    {
      id: 'quantity',
      header: 'Qty',
      width: 70,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'unit_price',
      header: 'Harga',
      width: 110,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.unit_price} onChange={(v) => onUpdate('unit_price', v)} disabled={isReadOnly} decimals={2} ariaLabel="unit_price" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'discount',
      header: 'Dis%',
      width: 65,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.discount_percent} onChange={(v) => onUpdate('discount_percent', v)} disabled={isReadOnly} decimals={2} ariaLabel="discount_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'tax',
      header: 'Pajak%',
      width: 65,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.tax_percent} onChange={(v) => onUpdate('tax_percent', v)} disabled={isReadOnly || tax.isAuto} decimals={2} ariaLabel="tax_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Faktur Penjualan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Faktur Penjualan', path: '/sales/invoices' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  if (invoice?.from_journal) return <JournalOriginNotice kind="Piutang" number={invoice.number} origin={invoice} />

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Faktur Penjualan' : 'Faktur Penjualan'}
        documentNumber={invoice?.number}
        status={status}
        readOnly={!isEditable}
        breadcrumb={[
          { label: 'Penjualan' },
          { label: 'Faktur Penjualan', path: '/sales/invoices' },
          { label: isCreate ? 'Buat Faktur Penjualan' : (invoice?.number ?? '') },
        ]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="sales_invoice" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={invoice?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          {hasPostedDependences && (
            <DocumentLockedBanner
              dependences={[{ type: 'Penerimaan', number: 'Lihat penerimaan terkait', status: 'posted', path: `/sales/receipts?invoice_id=${id}` }]}
            />
          )}

          {sourceDocs.inline}
          <FormSection title="Header">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">No. Faktur</Label>
              <Input
                {...register('invoice_number')}
                disabled={!isEditable}
                placeholder="Otomatis (kosongkan)"
                className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.invoice_number))}
              />
              <FieldError message={errors.invoice_number?.message} />
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Pelanggan <span className="text-red-500">*</span>
              </Label>
              <SearchableSelect cacheKey="contact"
                value={customerId ?? null}
                onChange={(v) => setValue('customer_id', v as number)}
                onSearch={(q) => kontakApi.search(q, 'customer')}
                placeholder="Pilih pelanggan..."
                disabled={!isEditable}
                error={errors.customer_id?.message}
                selectedOptions={invoice?.customer ? [{ value: invoice.customer.id, label: invoice.customer.name }] : []}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Tanggal <span className="text-red-500">*</span>
              </Label>
              <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
              <FieldError message={errors.date?.message} />
              <TransactionDateNotice control={control} name="date" enabled={isEditable} />
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jatuh Tempo</Label>
              <Input {...register('due_date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.due_date))} />
              <FieldError message={errors.due_date?.message} />
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Syarat Pembayaran</Label>
              <SearchableSelect cacheKey="payment-term"
                value={paymentTermId ?? null}
                onChange={(v) => setValue('payment_term_id', v)}
                onSearch={paymentTermsApi.search}
                placeholder="Pilih syarat pembayaran..."
                disabled={!isEditable}
                error={errors.payment_term_id?.message}
                selectedOptions={invoice?.payment_term ? [{ value: invoice.payment_term.id, label: invoice.payment_term.name }] : []}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="external-reference" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nomor Bukti</Label>
              <Input
                id="external-reference"
                {...register('external_reference')}
                disabled={!isEditable}
                placeholder="Nomor nota atau pesanan marketplace"
                className={cn('h-9 text-[13px]', fieldErrorClass(errors.external_reference))}
              />
              <FieldError message={errors.external_reference?.message} />
            </div>

            {(invoice?.sales_order_number || invoice?.delivery_order_number || invoice?.proforma_number) && (
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dokumen Sumber</Label>
                <p className="text-[13px] text-[#5c9ead]">
                  {invoice.sales_order_number ?? invoice.delivery_order_number ?? invoice.proforma_number}
                </p>
              </div>
            )}

            <DocumentTaxField
              tax={tax}
              partyLabel="pelanggan"
              disabled={!isEditable}
              onTaxableChange={(value) => setValue('is_taxable', value, { shouldDirty: true })}
              onTaxIncludedChange={(value) => setValue('tax_included', value, { shouldDirty: true })}
              untaxedReason={{ value: untaxedReason ?? '', onChange: (value) => setValue('untaxed_reason', value, { shouldDirty: true }) }}
            />

            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
          </FormSection>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
            <LineItemsTable
          errors={lineErrors}
              items={tax.lines}
              columns={columns}
              onAdd={() => setPickerTarget('append')}
              onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
              onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
              getSubtotal={lineBase}
              isReadOnly={!isEditable}
              addLabel="Tambah Item (pilih produk)"
            />
            <FormSummary
              subtotal={subtotal}
              taxAmount={tax.taxAmount} includedTaxAmount={tax.includedTaxAmount} isTaxIncluded={tax.isTaxIncluded} dppAmount={tax.dppAmount}
              grandTotal={subtotal + tax.taxAmount}
              paidAmount={invoice?.paid_amount} settlementDiscountAmount={Number(invoice?.settlement_discount_amount ?? 0)} withheldAmount={Number(invoice?.withheld_amount ?? 0)}
              balanceDue={invoice?.balance_due}
            />
          </div>
        </div>
      </FormLayout>

      <DeleteDocumentDialog
        isOpen={isDeleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={(reason) => void handleDelete(reason)}
        documentNumber={invoice?.number ?? ''}
        hasEffects={invoice?.status !== 'draft' && invoice?.status !== 'approved'}
        isLoading={remove.isPending}
      />

      {duplicateReference.dialog}
      <VoidConfirmDialog
        isOpen={isVoidOpen}
        onClose={() => setVoidOpen(false)}
        onConfirm={(reason) => void handleVoid(reason)}
        documentNumber={invoice?.number ?? ''}
        isLoading={voidInv.isPending}
      />
      <ProductPickerDialog
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        onConfirm={handlePickProducts}
        priceField="selling_price"
      />
      {sourceDocs.element}
      {invoice && (
        <DepositAllocationDialog
          mode="invoice"
          open={depositOpen}
          onClose={() => setDepositOpen(false)}
          invoice={{ id: invoice.id, number: invoice.number, date: invoice.date, customer_id: invoice.customer_id, balance_due: Number(invoice.balance_due) }}
        />
      )}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={invoice ? salesInvoicePrint(invoice) : null} />
    </>
  )
}
