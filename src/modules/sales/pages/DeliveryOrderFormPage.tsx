import { useEffect, useState } from 'react'
import { salesReturnApi } from '../services/salesReturnApi'
import { salesInvoiceApi } from '../services/salesInvoiceApi'
import { useSourceDocuments } from '@/components/shared/document/useSourceDocuments'
import { createdDocumentMessage } from '@/components/shared/document/createdDocumentMessage'
import { deliveryOrderSources } from '../services/salesSourceApi'
import { useParams, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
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
import { applyApiValidationErrors, getApiErrorMessage, getApiLineErrors, type LineItemErrorMap } from '@/lib/apiError'
import { cn, fieldErrorClass, toDateInputValue, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { useDeliveryOrder, useDeliveryOrderMutations } from '../hooks/useDeliveryOrderList'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { ProductPickerDialog } from '@/modules/master-data/components/ProductPickerDialog'
import { ProductPickCell } from '@/modules/master-data/components/ProductLinePicker'
import { toLineProduct, useProductLinePicker } from '@/modules/master-data/components/useProductLinePicker'
import { gudangApi } from '@/modules/master-data/services/gudangApi'
import { deliveryOrderSchema, type DeliveryOrderFormValues } from '../schemas/deliveryOrderSchema'
import { deliveryOrderApi } from '../services/deliveryOrderApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { deliveryOrderPrint } from '../print/salesPrint'

interface EditableLine {
  /** Baris yang sudah tersimpan; server memakainya untuk mempertahankan tautan ke dokumen asal. */
  id?: number
  product_id: number | null
  product?: { id: number; code: string; name: string } | null
  description: string
  quantity: number
}

const DEFAULT_LINE: EditableLine = { product_id: null, product: null, description: '', quantity: 1 }

export default function DeliveryOrderFormPage() {
  const { id } = useParams()
  // `/sales/delivery-orders/create` dan `/sales/delivery-orders/:id` merender komponen yang
  // sama, dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <DeliveryOrderFormPageContent key={id ?? 'create'} />
}

function DeliveryOrderFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const location = useLocation()
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useDeliveryOrder(id ? Number(id) : undefined)
  const order = data?.data
  const { create, update, ready, ship, deliver, cancel, void: voidDo, remove } = useDeliveryOrderMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { register, handleSubmit, control, getValues, setValue, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<DeliveryOrderFormValues>({
    resolver: zodResolver(deliveryOrderSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [lines, setLines] = useState<EditableLine[]>([DEFAULT_LINE])
  const sourceDocs = useSourceDocuments({ enabled: isCreate, sources: deliveryOrderSources, targetLabel: 'Pengiriman Barang', createPath: `${location.pathname}${location.search}`, targetPath: (newId) => `/sales/delivery-orders/${newId}` })
  const productPicker = useProductLinePicker<EditableLine>({ defaultLine: DEFAULT_LINE, setLines, priceField: 'selling_price' })

  // Error per baris dari backend (mis. lines.0.quantity) supaya baris yang

  // ditolak ikut ditandai, bukan cuma toast.

  const [lineErrors, setLineErrors] = useState<LineItemErrorMap>({})
  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah berefek dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)
  const [isDeliverConfirming, setDeliverConfirming] = useState(false)

  const status = (order?.status ?? 'draft') as DocumentStatus
  const isEditable = isCreate || order?.status === 'draft' || editing

  useEffect(() => {
    if (order) {
      reset({
        customer_id: order.customer_id,
        date: toDateInputValue(order.date),
        warehouse_id: order.warehouse_id,
        delivery_address: order.delivery_address ?? '',
        notes: order.notes ?? '',
      })
      setLines(order.lines.map((l) => ({
        id: l.id,
        product_id: l.product_id,
        product: l.product_id ? toLineProduct(l.product, l.product_id) : null,
        description: l.description,
        quantity: l.quantity,
      })))
    }
  }, [order, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<DeliveryOrderFormValues, EditableLine[]>({
    draftKey: `sales.delivery-order.${id ?? 'new'}`,
    control,
    getValues,
    reset,
    extra: lines,
    onRestoreExtra: (draftLines) => setLines(draftLines.length > 0 ? draftLines : [DEFAULT_LINE]),
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<DeliveryOrderFormValues>({
    id,
    basePath: '/sales/delivery-orders',
    createLabel: 'Pengiriman Barang Baru',
    sequenceQueryKey: ['sales', 'delivery-orders', 'adjacent'],
    fetchAdjacent: async (recordId) => (await deliveryOrderApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      if (creating) await create.mutateAsync({ ...values, lines })
      else await update.mutateAsync({ id: Number(id), payload: { ...values, lines } })
    },
    onSaved: () => {
      setEditing(false)
      formDraft.clearDraft()
      setLineErrors({})
    },
    successMessage: (creating) => (creating ? 'Pengiriman Barang berhasil dibuat.' : 'Pengiriman Barang berhasil diperbarui.'),
    onError: (saveError) => {
      // Backend memakai `delivery_date`/`shipping_address`, form memakai
      // `date`/`delivery_address` — dipetakan supaya pesan error mendarat di
      // input yang benar.
      setLineErrors(getApiLineErrors(saveError))
      applyApiValidationErrors(saveError, setError, { delivery_date: 'date', shipping_address: 'delivery_address' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan Pengiriman Barang.'))
    },
    canSave: isEditable,
  })

  const handleReady = async () => {
    try {
      await ready.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pengiriman Barang siap dikirim.')
    } catch (readyError) { toast.error(getApiErrorMessage(readyError, 'Gagal mengubah status Pengiriman Barang.')) }
  }

  const handleShip = async () => {
    try {
      await ship.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pengiriman Barang dalam pengiriman.')
    } catch (shipError) { toast.error(getApiErrorMessage(shipError, 'Gagal mengubah status Pengiriman Barang.')) }
  }

  const handleDeliver = async () => {
    setDeliverConfirming(true)
    try {
      await deliver.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pengiriman berhasil dikonfirmasi.')
    } catch (deliverError) { toast.error(getApiErrorMessage(deliverError, 'Gagal mengkonfirmasi pengiriman.')) }
    finally { setDeliverConfirming(false) }
  }

  const handleCancel = async () => {
    try {
      await cancel.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Pengiriman Barang dibatalkan.')
    } catch (cancelError) { toast.error(getApiErrorMessage(cancelError, 'Gagal membatalkan Pengiriman Barang.')) }
  }

  const handleVoid = async (reason: string) => {
    await voidDo.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Pengiriman Barang berhasil di-void.')
    setVoidOpen(false)
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      toast.success('Delivery order berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/sales/delivery-orders')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus pengiriman barang.')) }
  }

  const { openRecordTab: openFollowUpTab } = useRecordTab()
  const handleCreateInvoice = async () => {
    try {
      const res = await salesInvoiceApi.createFromDeliveryOrder(Number(id))
      const created = res.data as unknown as { id: number; status?: string; number?: string; return_number?: string; invoice_number?: string }
      toast.success(createdDocumentMessage('Faktur Penjualan', created.status))
      openFollowUpTab({ label: created.number ?? created.return_number ?? created.invoice_number ?? 'Faktur Penjualan', path: `/sales/invoices/${created.id}` })
    } catch (followUpError) { toast.error(getApiErrorMessage(followUpError, 'Gagal membuat faktur penjualan.')) }
  }
  const handleCreateReturn = async () => {
    try {
      const res = await salesReturnApi.createFromDeliveryOrder(Number(id))
      const created = res.data as unknown as { id: number; status?: string; number?: string; return_number?: string; invoice_number?: string }
      toast.success(createdDocumentMessage('Retur Penjualan', created.status))
      openFollowUpTab({ label: created.number ?? created.return_number ?? created.invoice_number ?? 'Retur Penjualan', path: `/sales/returns/${created.id}` })
    } catch (followUpError) { toast.error(getApiErrorMessage(followUpError, 'Gagal membuat retur penjualan.')) }
  }
  const actions: DocumentActionButton[] = []
  if (isCreate && sourceDocs.available) actions.push({ id: 'from_source', label: 'Ambil dari Dokumen', variant: 'neutral', onClick: sourceDocs.open })
  if (!isCreate && ['delivered', 'partially_invoiced'].includes(order?.status ?? '') && can('sales.invoices.create')) {
    actions.push({ id: 'create_invoice', label: 'Buat Faktur Penjualan', variant: 'primary', onClick: () => void handleCreateInvoice() })
  }
  if (!isCreate && ['shipped', 'delivered', 'partially_invoiced', 'invoiced'].includes(order?.status ?? '') && can('sales.returns.create')) {
    actions.push({ id: 'create_return', label: 'Buat Retur', variant: 'secondary', onClick: () => void handleCreateReturn() })
  }
  if (!isCreate && order && can('sales.delivery_orders.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(order?.status, ['draft', 'ready'])) {
    if (order?.status !== 'draft' && !editing && can('sales.delivery_orders.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('sales.delivery_orders.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (isEditable && can(isCreate ? 'sales.delivery_orders.create' : 'sales.delivery_orders.edit')) {
    actions.push({ id: 'save_draft', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (order?.status === 'draft' && can('sales.delivery_orders.edit')) {
      actions.push({ id: 'ready', label: 'Tandai Siap', variant: 'primary', onClick: () => void handleReady(), isLoading: ready.isPending })
    }
    if (order?.status === 'ready' && can('sales.delivery_orders.edit')) {
      actions.push({ id: 'ship', label: 'Kirim', variant: 'primary', onClick: () => void handleShip(), isLoading: ship.isPending })
    }
    if (order?.status === 'shipped' && can('sales.delivery_orders.edit')) {
      actions.push({ id: 'deliver', label: 'Konfirmasi Terima', variant: 'primary', onClick: () => void handleDeliver(), isLoading: deliver.isPending || isDeliverConfirming })
    }
    if (['draft', 'ready', 'shipped'].includes(order?.status ?? '') && can('sales.delivery_orders.edit')) {
      actions.push({ id: 'cancel', label: 'Batalkan', variant: 'neutral', onClick: () => void handleCancel(), isLoading: cancel.isPending })
    }
    if (order?.status === 'delivered' && can('sales.delivery_orders.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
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
      width: 220,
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
  ]

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Pengiriman Barang" breadcrumb={[{ label: 'Penjualan' }, { label: 'Pengiriman Barang', path: '/sales/delivery-orders' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Pengiriman Barang' : 'Pengiriman Barang'}
        documentNumber={order?.number}
        status={status}
        breadcrumb={[
          { label: 'Penjualan' },
          { label: 'Pengiriman Barang', path: '/sales/delivery-orders' },
          { label: isCreate ? 'Buat Pengiriman Barang' : (order?.number ?? '') },
        ]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="delivery_order" documentId={id} />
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
                value={watch('customer_id') ?? null}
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
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Gudang <span className="text-red-500">*</span></Label>
              <SearchableSelect cacheKey="warehouse"
                value={watch('warehouse_id') ?? null}
                onChange={(v) => setValue('warehouse_id', v)}
                onSearch={gudangApi.search}
                placeholder="Pilih gudang..."
                disabled={!isEditable}
                error={errors.warehouse_id?.message}
                selectedOptions={order?.warehouse ? [{ value: order.warehouse.id, label: order.warehouse.name }] : []}
              />
            </div>

            {order?.sales_order_number && (
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Dari Pesanan Penjualan</Label>
                <p className="text-[13px] font-medium text-[#5c9ead]">{order.sales_order_number}</p>
              </div>
            )}

            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Alamat Pengiriman</Label>
              <Textarea {...register('delivery_address')} disabled={!isEditable} placeholder="Alamat pengiriman..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.delivery_address))} rows={2} />
              <FieldError message={errors.delivery_address?.message} />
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
          errors={lineErrors}
              items={lines}
              columns={columns}
              onAdd={productPicker.openAppend}
              onRemove={(i) => setLines((prev) => prev.filter((_, idx) => idx !== i))}
              onUpdate={(i, field, value) => setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l))}
              isReadOnly={!isEditable}
              addLabel="Tambah Item (pilih produk)"
            />
          </div>
        </div>
      </FormLayout>

      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={order?.number ?? ''} hasEffects={!['draft', 'ready', 'shipped', 'cancelled'].includes(order?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog
        isOpen={isVoidOpen}
        onClose={() => setVoidOpen(false)}
        onConfirm={(reason) => void handleVoid(reason)}
        documentNumber={order?.number ?? ''}
        isLoading={voidDo.isPending}
      />
      <ProductPickerDialog {...productPicker.dialogProps} />
      {sourceDocs.element}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={order ? deliveryOrderPrint(order) : null} />
    </>
  )
}
