import { useEffect, useState } from 'react'
import { createdDocumentMessage } from '@/components/shared/document/createdDocumentMessage'
import { WarehousePickDialog } from '@/components/shared/document/WarehousePickDialog'
import { proformaApi } from '../services/proformaApi'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { salesOrderSources } from '../services/salesSourceApi'
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, toDateInputValue, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { useSalesOrder, useSalesOrderMutations } from '../hooks/useSalesOrderList'
import { useDeliveryOrderMutations } from '../hooks/useDeliveryOrderList'
import { useSalesInvoiceMutations } from '../hooks/useSalesInvoiceList'
import { useRecordTab } from '@/hooks/useRecordTab'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { paymentTermsApi } from '@/modules/master-data/services/paymentTermsApi'
import { salesOrderSchema, type SalesOrderFormValues } from '../schemas/salesOrderSchema'
import { salesOrderApi } from '../services/salesOrderApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { salesOrderPrint } from '../print/salesPrint'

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
  delivered_quantity?: number
  invoiced_quantity?: number
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, description: '', quantity: 1, unit_price: 0, discount_percent: 0, tax_percent: 0 }

function lineSubtotal(l: EditableLine) {
  return l.quantity * l.unit_price * (1 - l.discount_percent / 100)
}

function toOrderLine<T extends EditableLine>(line: T): Omit<T, 'delivered_quantity' | 'invoiced_quantity'> {
  const { delivered_quantity, invoiced_quantity, ...editable } = line
  void delivered_quantity
  void invoiced_quantity
  return editable
}

export default function SalesOrderFormPage() {
  const { id } = useParams()
  // `/sales/orders/create` dan `/sales/orders/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah. Alur ?from_quotation tetap aman:
  // begitu konversi selesai, `navigate(..., { replace: true })` mengubah `id` di URL
  // sehingga key ini otomatis berubah juga.
  return <SalesOrderFormPageContent key={id ?? 'create'} />
}

function SalesOrderFormPageContent() {
  // `navigate` masih dipakai alur deep link ?from_quotation yang tidak lahir dari tab.
  const navigate = useNavigate()
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const isCreate = !id
  const location = useLocation()
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useSalesOrder(id ? Number(id) : undefined)
  const order = data?.data
  const { create, createFromQuotation, update, approve, confirm, cancel } = useSalesOrderMutations()
  const { createFromSalesOrder: createDelivery } = useDeliveryOrderMutations()
  const { openRecordTab } = useRecordTab()
  const { createFromSalesOrder: createInvoice } = useSalesInvoiceMutations()

  const { control, register, handleSubmit, getValues, setValue, setError, reset, formState: { errors, isSubmitting } } = useForm<SalesOrderFormValues>({
    resolver: zodResolver(salesOrderSchema),
    defaultValues: { date: todayInputValue() },
  })
  const customerId = useWatch({ control, name: 'customer_id' })
  const paymentTermId = useWatch({ control, name: 'payment_term_id' })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: salesOrderSources, targetLabel: 'Pesanan Penjualan', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/sales/orders/${newId}` })
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, applyProduct: (product, line) => ({ ...line, unit_price: product.selling_price ?? 0 }), priceField: 'selling_price' })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  const [isCreatingFromQuotation, setCreatingFromQuotation] = useState(false)

  const status = (order?.status ?? 'draft') as DocumentStatus
  // Pesanan yang sudah disetujui atau dikonfirmasi bisa diedit lewat tombol Edit selama backend
  // menandainya `is_editable` (belum ada dokumen turunan yang merujuk ke barisnya).
  const [editing, setEditing] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const canEditExisting = !isCreate && order?.status !== 'draft' && order?.is_editable === true
  const isEditable = isCreate || order?.status === 'draft' || (canEditExisting && editing)
  const subtotal = lines.reduce((s, l) => s + lineSubtotal(l), 0)
  const tax = useDocumentTax({
    kind: 'sales',
    lines,
    lineBase: lineSubtotal,
    date: useWatch({ control, name: 'date' }),
    isTaxable: useWatch({ control, name: 'is_taxable' }),
    isTaxIncluded: useWatch({ control, name: 'tax_included' }),
    contactId: customerId,
    isEditable,
    followCompany: isCreate,
  })

  useEffect(() => {
    const quotationId = searchParams.get('from_quotation')
    if (quotationId && isCreate) {
      const timer = window.setTimeout(() => setCreatingFromQuotation(true), 0)
      createFromQuotation.mutateAsync(Number(quotationId))
        .then((res) => navigate(`/sales/orders/${res.data.id}`, { replace: true }))
        .catch((convertError: unknown) => toast.error(getApiErrorMessage(convertError, 'Gagal membuat Pesanan Penjualan dari penawaran.')))
        .finally(() => setCreatingFromQuotation(false))
      return () => window.clearTimeout(timer)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (order) {
      reset({
        customer_id: order.customer_id,
        date: toDateInputValue(order.date),
        payment_term_id: order.payment_term_id,
        delivery_address: order.delivery_address ?? '',
        notes: order.notes ?? '', ...documentTaxValues(order),
      })
      const timer = window.setTimeout(() => {
        setLines(order.lines.map((l) => ({
          id: l.id,
          product_id: l.product_id,
          product: l.product,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent, tax_percent: l.tax_percent, included_tax: l.included_tax,
          delivered_quantity: l.delivered_quantity,
          invoiced_quantity: l.invoiced_quantity,
        })))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [order, reset, resetKey])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<SalesOrderFormValues, EditableLine[]>({
    draftKey: `sales.order.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<SalesOrderFormValues>({
    id,
    basePath: '/sales/orders',
    createLabel: 'Pesanan Penjualan Baru',
    sequenceQueryKey: ['sales', 'orders', 'adjacent'],
    fetchAdjacent: async (recordId) => (await salesOrderApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const taxed = tax.toPayload()
      const payload = { ...values, ...taxed, lines: taxed.lines.map(toOrderLine) }
      if (creating) await create.mutateAsync(payload)
      else await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      formDraft.clearDraft()
      setLineErrors({})
      setEditing(false)
    },
    successMessage: (creating) => (creating ? 'Pesanan Penjualan berhasil dibuat.' : 'Pesanan Penjualan berhasil diperbarui.'),
    onError: (saveError) => {
      // Backend memakai `order_date`/`shipping_address`, form memakai
      // `date`/`delivery_address` — dipetakan supaya pesan error mendarat di
      // input yang benar.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { order_date: 'date', shipping_address: 'delivery_address' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan Pesanan Penjualan.'))
    },
    canSave: isEditable,
  })

  const handleApprove = async () => {
    try {
      await approve.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pesanan Penjualan berhasil di-approve.')
    } catch (approveError) { toast.error(getApiErrorMessage(approveError, 'Gagal approve Pesanan Penjualan.')) }
  }

  const handleConfirm = async () => {
    try {
      await confirm.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pesanan Penjualan berhasil dikonfirmasi.')
    } catch (confirmError) { toast.error(getApiErrorMessage(confirmError, 'Gagal konfirmasi Pesanan Penjualan.')) }
  }

  const handleCancel = async () => {
    try {
      await cancel.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pesanan Penjualan dibatalkan.')
    } catch (cancelError) { toast.error(getApiErrorMessage(cancelError, 'Gagal membatalkan Pesanan Penjualan.')) }
  }

  // Langkah lanjutan SO yang sudah dikonfirmasi: dokumen dibuat dari sisa qty SO
  // lalu dibuka untuk diperiksa sebelum dikirim/diposting.
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const handleCreateDelivery = async (warehouseId: number | null) => {
    const res = await createDelivery.mutateAsync({ id: Number(id), warehouseId })
    toast.success(createdDocumentMessage('Pengiriman Barang', res.data.status))
    openRecordTab({ label: res.data.number ?? 'Pengiriman Barang', path: `/sales/delivery-orders/${res.data.id}` })
  }
  const handleCreateInvoice = async () => {
    try {
      const res = await createInvoice.mutateAsync(Number(id))
      toast.success('Faktur Penjualan dibuat dari Pesanan Penjualan.')
      openRecordTab({ label: res.data.number ?? 'Faktur Penjualan', path: `/sales/invoices/${res.data.id}` })
    } catch (convertError) { toast.error(getApiErrorMessage(convertError, 'Gagal membuat faktur penjualan dari Pesanan Penjualan.')) }
  }
  const isFollowUpStatus = !!order && !['draft', 'approved', 'cancelled', 'closed', 'void'].includes(order.status as string)
  const hasUndelivered = order?.can_deliver ?? !!order?.lines.some((l) => (l.delivered_quantity ?? 0) < l.quantity)
  const hasUninvoiced = !!order?.lines.some((l) => (l.invoiced_quantity ?? 0) < l.quantity)

  const handleCreateProforma = async () => {
    try {
      const res = await proformaApi.createFromSalesOrder(Number(id))
      const created = res.data as unknown as { id: number; number?: string; return_number?: string; invoice_number?: string }
      toast.success('Faktur Sementara dibuat sebagai draft.')
      openRecordTab({ label: created.number ?? created.return_number ?? created.invoice_number ?? 'Faktur Sementara', path: `/sales/proformas/${created.id}` })
    } catch (followUpError) { toast.error(getApiErrorMessage(followUpError, 'Gagal membuat faktur sementara.')) }
  }
  const actions: DocumentActionButton[] = []
  if (isCreate && sourceDocs.available) actions.push({ id: 'from_source', label: 'Ambil dari Dokumen', variant: 'neutral', onClick: sourceDocs.open })
  if (canEditExisting && !editing && can('sales.orders.edit')) {
    actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => { setEditing(false); setLineErrors({}); setResetKey((key) => key + 1) } })
  }
  if (!isCreate && !editing && ['approved', 'confirmed', 'partially_delivered', 'delivered'].includes(order?.status ?? '') && can('sales.proformas.create') && can('sales.documents.convert')) {
    actions.push({ id: 'create_proforma', label: 'Buat Faktur Sementara', variant: 'secondary', onClick: () => void handleCreateProforma() })
  }
  if (!isCreate && order && can('sales.orders.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (isEditable && can(isCreate ? 'sales.orders.create' : 'sales.orders.edit')) {
    actions.push({ id: 'save_draft', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate && !editing) {
    if (order?.status === 'draft' && can('sales.orders.approve')) {
      actions.push({ id: 'approve', label: 'Approve', variant: 'primary', onClick: () => void handleApprove(), isLoading: approve.isPending })
    }
    if (order?.status === 'approved' && can('sales.orders.approve')) {
      actions.push({ id: 'confirm', label: 'Konfirmasi', variant: 'primary', onClick: () => void handleConfirm(), isLoading: confirm.isPending })
    }
    if (isFollowUpStatus && hasUndelivered && can('sales.delivery_orders.create')) {
      actions.push({ id: 'create_delivery', label: 'Buat Pengiriman Barang', variant: 'primary', onClick: () => setDeliveryOpen(true) })
    }
    if (isFollowUpStatus && hasUninvoiced && can('sales.invoices.create')) {
      // Pesanan yang sudah punya pengiriman difaktur dari pengiriman itu, supaya stok tidak tercatat dua kali.
      const mustUseDelivery = order?.can_invoice_directly === false
      actions.push({
        id: 'create_invoice', label: 'Buat Faktur Penjualan', variant: 'secondary', onClick: () => void handleCreateInvoice(), isLoading: createInvoice.isPending,
        disabled: mustUseDelivery,
        tooltip: mustUseDelivery ? 'Pesanan ini sudah punya Pengiriman Barang. Buat fakturnya dari halaman Pengiriman Barang itu, supaya stok tidak tercatat dua kali.' : undefined,
      })
    }
    if (['draft', 'approved'].includes(order?.status ?? '') && can('sales.orders.edit')) {
      actions.push({ id: 'cancel', label: 'Batalkan', variant: 'destructive', onClick: () => void handleCancel(), isLoading: cancel.isPending })
    }
  }

  const showTracking = !isCreate && order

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
      width: 180,
      render: ({ item, isReadOnly, onUpdate }) => (
        <Input value={item.description} onChange={(e) => onUpdate('description', e.target.value)} disabled={isReadOnly} placeholder="Deskripsi..." className={cn('h-8 text-[12px]', FLUSH_INPUT_CLASS)} />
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
      header: 'Dis%',
      width: 70,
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
    ...(showTracking ? [
      {
        id: 'delivered',
        header: 'Terkirim',
        width: 90,
        align: 'right' as const,
        render: ({ item }: { item: EditableLine }) => (
          <span className="text-[12px] tabular-nums text-[#64748b]">{item.delivered_quantity ?? 0}</span>
        ),
      },
      {
        id: 'invoiced',
        header: 'Diinvoice',
        width: 90,
        align: 'right' as const,
        render: ({ item }: { item: EditableLine }) => (
          <span className="text-[12px] tabular-nums text-[#64748b]">{item.invoiced_quantity ?? 0}</span>
        ),
      },
    ] : []),
  ]

  if (isCreatingFromQuotation || (!isCreate && isLoading)) {
    return (
      <FormLayout title="Pesanan Penjualan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Pesanan Penjualan', path: '/sales/orders' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
    <FormLayout
      title={isCreate ? 'Buat Pesanan Penjualan' : 'Pesanan Penjualan'}
      documentNumber={order?.number}
      status={status}
      breadcrumb={[
        { label: 'Penjualan' },
        { label: 'Pesanan Penjualan', path: '/sales/orders' },
        { label: isCreate ? 'Buat Pesanan Penjualan' : (order?.number ?? '') },
      ]}
      headerActions={
        <>
          <RecordNavButtons {...navProps} isBusy={isSubmitting} />
          <DocumentActionBar placement="header" documentStatus={status} documentNumber={order?.number} actions={actions} />
        </>
      }
    >
      <div className="space-y-3">
        {sourceDocs.inline}
        <FormSection title="Header">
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
              selectedOptions={order?.customer ? [{ value: order.customer.id, label: order.customer.name }] : []}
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
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Syarat Pembayaran</Label>
            <SearchableSelect cacheKey="payment-term"
              value={paymentTermId ?? null}
              onChange={(v) => setValue('payment_term_id', v)}
              onSearch={paymentTermsApi.search}
              placeholder="Pilih syarat pembayaran..."
              disabled={!isEditable}
              error={errors.payment_term_id?.message}
              selectedOptions={order?.payment_term ? [{ value: order.payment_term.id, label: order.payment_term.name }] : []}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-2">
            <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Alamat Pengiriman</Label>
            <Textarea {...register('delivery_address')} disabled={!isEditable} placeholder="Alamat pengiriman..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.delivery_address))} rows={2} />
            <FieldError message={errors.delivery_address?.message} />
          </div>

          {order?.quotation_number && (
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dari Penawaran</Label>
              <p className="text-[13px] font-medium text-[#5c9ead]">{order.quotation_number}</p>
            </div>
          )}

          <DocumentTaxField
            tax={tax}
            partyLabel="pelanggan"
            disabled={!isEditable}
            onTaxableChange={(value) => setValue('is_taxable', value, { shouldDirty: true })}
            onTaxIncludedChange={(value) => setValue('tax_included', value, { shouldDirty: true })}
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
            onAdd={productPicker.openAppend}
            onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
            onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
            getSubtotal={lineSubtotal}
            isReadOnly={!isEditable}
            addLabel="Tambah Item (pilih produk)"
          />
          <FormSummary subtotal={subtotal} taxAmount={tax.taxAmount} includedTaxAmount={tax.includedTaxAmount} isTaxIncluded={tax.isTaxIncluded} dppAmount={tax.dppAmount} grandTotal={subtotal + tax.taxAmount} />
        </div>
      </div>
    </FormLayout>
      <ProductPickerDialog {...productPicker.dialogProps} />
      {sourceDocs.element}
      {deliveryOpen && (
        <WarehousePickDialog targetLabel="Pengiriman Barang" warehouseLabel="Gudang Asal" description="Barang yang belum dikirim dari pesanan ini diambil dari gudang yang dipilih." onClose={() => setDeliveryOpen(false)} onConfirm={handleCreateDelivery} />
      )}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={order ? salesOrderPrint(order) : null} />
    </>
  )
}
