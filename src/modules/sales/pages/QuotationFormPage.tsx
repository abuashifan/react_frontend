import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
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
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useQuotation, useQuotationMutations } from '../hooks/useQuotationList'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { salesOrderApi } from '../services/salesOrderApi'
import { quotationApi } from '../services/quotationApi'
import { quotationSchema, type QuotationFormValues } from '../schemas/quotationSchema'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { cn, fieldErrorClass, toDateInputValue, todayInputValue } from '@/lib/utils'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { quotationPrint } from '../print/salesPrint'

interface EditableLine {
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

function lineSubtotal(l: EditableLine) {
  return l.quantity * l.unit_price * (1 - l.discount_percent / 100)
}

export default function QuotationFormPage() {
  const { id } = useParams()
  // `/sales/quotations/create` dan `/sales/quotations/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <QuotationFormPageContent key={id ?? 'create'} />
}

function QuotationFormPageContent() {
  const { openRecordTab } = useRecordTab()
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useQuotation(id ? Number(id) : undefined)
  const quotation = data?.data
  const { create, update, send, approve, accept, reject, cancel } = useQuotationMutations()

  const { register, handleSubmit, control, getValues, setValue, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, applyProduct: (product, line) => ({ ...line, unit_price: product.selling_price ?? 0 }), priceField: 'selling_price' })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  const [isConverting, setConverting] = useState(false)

  const status = (quotation?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || quotation?.status === 'draft'
  const subtotal = lines.reduce((s, l) => s + lineSubtotal(l), 0)
  const tax = useDocumentTax({
    kind: 'sales',
    lines,
    lineBase: lineSubtotal,
    date: useWatch({ control, name: 'date' }),
    isTaxable: useWatch({ control, name: 'is_taxable' }),
    isTaxIncluded: useWatch({ control, name: 'tax_included' }),
    contactId: useWatch({ control, name: 'customer_id' }),
    isEditable,
    followCompany: isCreate,
  })

  useEffect(() => {
    if (quotation) {
      reset({
        customer_id: quotation.customer_id,
        date: toDateInputValue(quotation.date),
        expiry_date: toDateInputValue(quotation.expiry_date),
        notes: quotation.notes ?? '', ...documentTaxValues(quotation),
      })
      setLines(quotation.lines.map((l) => ({
        product_id: l.product_id,
        product: l.product,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unit_price,
        discount_percent: l.discount_percent, tax_percent: l.tax_percent, included_tax: l.included_tax,
      })))
    }
  }, [quotation, reset])

  const updateLine = (index: number, field: string, value: unknown) => {
    setLines((prev) => prev.map((l, i) => i === index ? { ...l, [field]: value } : l))
  }


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<QuotationFormValues, EditableLine[]>({
    draftKey: `sales.quotation.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<QuotationFormValues>({
    id,
    basePath: '/sales/quotations',
    createLabel: 'Penawaran Penjualan Baru',
    // Prefix harus sama dengan yang di-invalidate mutation (`['sales', 'quotations']`)
    // supaya urutan ikut disegarkan begitu ada record baru tersimpan.
    sequenceQueryKey: ['sales', 'quotations', 'adjacent'],
    fetchAdjacent: async (recordId) => (await quotationApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      if (creating) await create.mutateAsync({ ...values, ...tax.toPayload() })
      else await update.mutateAsync({ id: Number(id), payload: { ...values, ...tax.toPayload() } })
    },
    onSaved: () => {
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: (creating) => (creating ? 'Draft berhasil disimpan.' : 'Draft berhasil diperbarui.'),
    onError: (saveError) => {
      // Backend memvalidasi dengan nama field-nya sendiri (`quotation_date`,
      // `valid_until`), jadi dipetakan ke nama field form supaya pesannya muncul
      // tepat di input yang salah, bukan hilang.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { quotation_date: 'date', valid_until: 'expiry_date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan draft.'))
    },
    // Dokumen non-draft read-only: Prev/Next cukup berpindah tanpa menyimpan.
    canSave: isEditable,
  })

  const handleSend = async () => {
    try {
      await send.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Penawaran berhasil dikirim.')
    } catch (sendError) { toast.error(getApiErrorMessage(sendError, 'Gagal mengirim penawaran.')) }
  }

  const handleApprove = async () => {
    try {
      await approve.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Penawaran berhasil di-approve.')
    } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve penawaran.')) }
  }

  const handleAccept = async () => {
    try {
      await accept.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Penawaran diterima.')
    } catch (acceptError) { toast.error(getApiErrorMessage(acceptError, 'Gagal menerima penawaran.')) }
  }

  const handleReject = async () => {
    try {
      await reject.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Penawaran ditolak.')
    } catch (rejectError) { toast.error(getApiErrorMessage(rejectError, 'Gagal menolak penawaran.')) }
  }

  const handleCancel = async () => {
    try {
      await cancel.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Penawaran dibatalkan.')
    } catch (cancelError) { toast.error(getApiErrorMessage(cancelError, 'Gagal membatalkan penawaran.')) }
  }

  const handleConvertToSO = async () => {
    setConverting(true)
    try {
      const res = await salesOrderApi.createFromQuotation(Number(id))
      formDraft.clearDraft()
      toast.success('Pesanan Penjualan berhasil dibuat.')
      // Hasil konversi jadi tab baru, bukan menggantikan tab quotation asalnya —
      // user biasanya masih perlu melihat dokumen sumbernya.
      openRecordTab({ label: res.data.number, path: `/sales/orders/${res.data.id}` })
    } catch (convertError) { toast.error(getApiErrorMessage(convertError, 'Gagal membuat Pesanan Penjualan.')) }
    finally { setConverting(false) }
  }

  const actions: DocumentActionButton[] = []
  if (!isCreate && quotation && can('sales.quotations.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (isEditable && can(isCreate ? 'sales.quotations.create' : 'sales.quotations.edit')) {
    actions.push({ id: 'save_draft', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (quotation?.status === 'draft' && can('sales.quotations.edit')) {
      actions.push({ id: 'send', label: 'Kirim', variant: 'primary', onClick: () => void handleSend(), isLoading: send.isPending })
    }
    if (quotation?.status === 'sent' && can('sales.quotations.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => void handleApprove(), isLoading: approve.isPending })
      actions.push({ id: 'reject', label: 'Tolak', variant: 'neutral', onClick: () => void handleReject(), isLoading: reject.isPending })
    }
    if (quotation?.status === 'approved' && can('sales.quotations.approve')) {
      actions.push({ id: 'accept', label: 'Terima', variant: 'primary', onClick: () => void handleAccept(), isLoading: accept.isPending })
      actions.push({ id: 'reject', label: 'Tolak', variant: 'neutral', onClick: () => void handleReject(), isLoading: reject.isPending })
    }
    if (quotation?.status === 'accepted' && can('sales.orders.create')) {
      actions.push({ id: 'convert', label: 'Ubah jadi Pesanan Penjualan', variant: 'primary', onClick: () => void handleConvertToSO(), isLoading: isConverting })
    }
    if (['draft', 'sent', 'approved'].includes(quotation?.status ?? '') && can('sales.quotations.edit')) {
      actions.push({ id: 'cancel', label: 'Batalkan', variant: 'destructive', onClick: () => void handleCancel(), isLoading: cancel.isPending })
    }
  }

  const columns: LineItemColumn<EditableLine>[] = [
    {
      id: 'product',
      header: 'Produk',
      width: 200,
      render: ({ item, index, isReadOnly }) => <ProductPickCell product={item.product} disabled={isReadOnly} onClick={() => productPicker.openAt(index)} />,
    },
    {
      id: 'description',
      header: 'Deskripsi',
      width: 200,
      render: ({ item, isReadOnly, onUpdate }) => (
        <Input
          value={item.description}
          onChange={(e) => onUpdate('description', e.target.value)}
          disabled={isReadOnly}
          placeholder="Deskripsi item..."
          className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)}
        />
      ),
    },
    {
      id: 'quantity',
      header: 'Qty',
      width: 80,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.quantity} onChange={(v) => onUpdate('quantity', v)} disabled={isReadOnly} decimals={2} ariaLabel="quantity" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'unit_price',
      header: 'Harga',
      width: 120,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.unit_price} onChange={(v) => onUpdate('unit_price', v)} disabled={isReadOnly} decimals={2} ariaLabel="unit_price" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'discount',
      header: 'Diskon %',
      width: 80,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.discount_percent} onChange={(v) => onUpdate('discount_percent', v)} disabled={isReadOnly} decimals={2} ariaLabel="discount_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
    {
      id: 'tax',
      header: 'Pajak%',
      width: 70,
      align: 'right',
      render: ({ item, isReadOnly, onUpdate }) => (
        <AmountInput value={item.tax_percent} onChange={(v) => onUpdate('tax_percent', v)} disabled={isReadOnly || tax.isAuto} decimals={2} ariaLabel="tax_percent" className={cn(FLUSH_INPUT_CLASS, 'text-right')} />
      ),
    },
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Penawaran Penjualan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Penawaran Penjualan', path: '/sales/quotations' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
    <FormLayout
      title={isCreate ? 'Buat Penawaran Penjualan' : 'Penawaran Penjualan'}
      documentNumber={quotation?.number}
      status={status}
      readOnly={!isEditable}
      breadcrumb={[
        { label: 'Penjualan' },
        { label: 'Penawaran Penjualan', path: '/sales/quotations' },
        { label: isCreate ? 'Buat Penawaran Penjualan' : (quotation?.number ?? '') },
      ]}
      headerActions={
        <>
          <RecordNavButtons {...navProps} isBusy={isSubmitting} />
          <DocumentActionBar placement="header" documentStatus={status} documentNumber={quotation?.number} actions={actions} />
        </>
      }
    >
      <div className="space-y-3">
        <FormSection title="Header">
          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
              Pelanggan <span className="text-red-500">*</span>
            </Label>
            <SearchableSelect cacheKey="contact"
              value={watch('customer_id') ?? null}
              onChange={(v) => setValue('customer_id', v as number)}
              onSearch={(q) => kontakApi.search(q, 'customer')}
              placeholder="Pilih pelanggan..."
              disabled={!isEditable}
              error={errors.customer_id?.message}
              selectedOptions={quotation?.customer ? [{ value: quotation.customer.id, label: quotation.customer.name }] : []}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
              Tanggal <span className="text-red-500">*</span>
            </Label>
            <Input {...register('date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.date))} />
            <FieldError message={errors.date?.message} />
          </div>

          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Expired Date</Label>
            <Input {...register('expiry_date')} type="date" disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.expiry_date))} />
            <FieldError message={errors.expiry_date?.message} />
          </div>

          <DocumentTaxField
            tax={tax}
            partyLabel="pelanggan"
            disabled={!isEditable}
            onTaxableChange={(value) => setValue('is_taxable', value, { shouldDirty: true })}
            onTaxIncludedChange={(value) => setValue('tax_included', value, { shouldDirty: true })}
          />

          <div className="flex flex-col gap-1 md:col-span-2">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
            <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan tambahan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
            <FieldError message={errors.notes?.message} />
          </div>
        </FormSection>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Item</p>
          <LineItemsTable
          errors={lineErrors}
            items={tax.lines}
            columns={columns}
            onAdd={productPicker.openAppend}
            onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
            onUpdate={(i, field, value) => updateLine(i, field, value)}
            getSubtotal={lineSubtotal}
            isReadOnly={!isEditable}
            addLabel="Tambah Item (pilih produk)"
            emptyLabel="Belum ada item"
          />
          <FormSummary subtotal={subtotal} taxAmount={tax.taxAmount} includedTaxAmount={tax.includedTaxAmount} isTaxIncluded={tax.isTaxIncluded} dppAmount={tax.dppAmount} grandTotal={subtotal + tax.taxAmount} />
        </div>
      </div>
    </FormLayout>
      <ProductPickerDialog {...productPicker.dialogProps} />
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={quotation ? quotationPrint(quotation) : null} />
    </>
  )
}
