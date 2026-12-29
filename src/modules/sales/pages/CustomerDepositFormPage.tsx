import { useEffect, useState } from 'react'
import { DepositAllocationDialog } from '../components/DepositAllocationDialog'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { DocumentActionBar, type DocumentActionButton } from '@/components/shared/document/DocumentActionBar'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { DeleteDocumentDialog } from '@/components/shared/document/DeleteDocumentDialog'
import { DepositRefundDialog } from '@/components/shared/document/DepositRefundDialog'
import { DepositUsageSection } from '@/components/shared/document/DepositUsageSection'
import { useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { useRecordTab } from '@/hooks/useRecordTab'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { useToast } from '@/hooks/useToast'
import { usePermission } from '@/hooks/usePermission'
import { useCustomerDeposit, useCustomerDepositMutations } from '../hooks/useCustomerDepositList'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { customerDepositSchema, type CustomerDepositFormValues } from '../schemas/customerDepositSchema'
import { customerDepositApi } from '../services/customerDepositApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'
import { cn, fieldErrorClass, formatCurrency, toDateInputValue, todayInputValue } from '@/lib/utils'
import type { DocumentStatus } from '@/types/common.types'
import { usePersistentFormDraft } from '@/hooks/usePersistentFormDraft'
import { DocumentHistoryButton } from '@/modules/accounting/components/DocumentHistoryButton'
import { DocumentPrintDialog } from '@/components/shared/print/DocumentPrintDialog'
import { customerDepositPrint } from '../print/salesPrint'

export default function CustomerDepositFormPage() {
  const { id } = useParams()
  // `/sales/customer-deposits/create` dan `/sales/customer-deposits/:id` merender komponen
  // yang sama, dan React Router tidak me-remount otomatis saat berpindah di antara keduanya
  // (hanya param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <CustomerDepositFormPageContent key={id ?? 'create'} />
}

function CustomerDepositFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const { toast } = useToast()
  const { can } = usePermission()
  const [printOpen, setPrintOpen] = useState(false)

  const { data, isLoading } = useCustomerDeposit(id ? Number(id) : undefined)
  const deposit = data?.data
  const { create, post, void: voidDep, remove, update, refund, voidRefund, voidAllocation } = useCustomerDepositMutations()
  const { canChange } = useTransactionEditMode()
  const { closeRecordTab } = useRecordTab()

  const { register, handleSubmit, control, getValues, setValue, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<CustomerDepositFormValues>({
    resolver: zodResolver(customerDepositSchema),
    defaultValues: { date: todayInputValue() },
  })

  const [isVoidOpen, setVoidOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  // Mode open: dokumen yang sudah berefek dibuka untuk diedit lewat tombol Edit.
  const [editing, setEditing] = useState(false)

  const status = (deposit?.status ?? 'draft') as DocumentStatus
  const refundedTotal = (deposit?.refunds ?? []).reduce((total, row) => total + row.amount, 0)
  // Uang muka yang sudah diposting dan masih bersisa bisa dialokasikan ke faktur pelanggan yang belum lunas.
  const [allocateOpen, setAllocateOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const hasRemaining = !isCreate && !!deposit && ['posted', 'partially_allocated'].includes(deposit.status) && Number(deposit.remaining_amount) > 0
  const canAllocate = hasRemaining && can('sales.deposits.approve')
  const isEditable = isCreate || deposit?.status === 'draft' || editing

  useEffect(() => {
    if (deposit) {
      reset({
        customer_id: deposit.customer_id,
        date: toDateInputValue(deposit.date),
        cash_bank_account_id: deposit.cash_bank_account_id,
        amount: deposit.amount,
        notes: deposit.notes ?? '',
      })
    }
  }, [deposit, reset])


  // Form ini di-remount saat tab record/create berpindah (lihat `key` di wrapper
  // default export), jadi isian yang belum tersimpan dipersist ke localStorage agar
  // tidak hilang saat user pindah tab lalu kembali. Didaftarkan setelah efek reset
  // dari data server supaya draft menang atas nilai server (urutan efek = urutan deklarasi).
  const formDraft = usePersistentFormDraft<CustomerDepositFormValues>({
    draftKey: `sales.customer-deposit.${id ?? 'new'}`,
    control,
    getValues,
    reset,
  })

  const { saveAndClose, navProps } = useRecordFormNavigation<CustomerDepositFormValues>({
    id,
    basePath: '/sales/customer-deposits',
    createLabel: 'Uang Muka Baru',
    sequenceQueryKey: ['sales', 'customer-deposits', 'adjacent'],
    fetchAdjacent: async (recordId) => (await customerDepositApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const payload = values
      if (creating) await create.mutateAsync(payload)
      else await update.mutateAsync({ id: Number(id), payload })
    },
    onSaved: () => {
      formDraft.clearDraft()
      setEditing(false)
    },
    successMessage: () => 'Uang Muka berhasil disimpan.',
    onError: (saveError) => {
      // Backend memvalidasi tanggal sebagai `deposit_date`, form memakai `date`.
      applyApiValidationErrors(saveError, setError, { deposit_date: 'date' })
      toast.error(getApiErrorMessage(saveError, 'Gagal menyimpan uang muka.'))
    },
    // Deposit tersimpan langsung terposting: hanya form create yang bisa disimpan.
    canSave: isEditable,
  })

  const handlePost = async () => {
    try {
      await post.mutateAsync(Number(id))
      formDraft.clearDraft()
      toast.success('Uang Muka berhasil diposting.')
    } catch (postError) { toast.error(getApiErrorMessage(postError, 'Gagal memposting uang muka.')) }
  }

  const handleVoid = async (reason: string) => {
    await voidDep.mutateAsync({ id: Number(id), reason })
    formDraft.clearDraft()
    toast.success('Uang Muka berhasil di-void.')
    setVoidOpen(false)
  }

  const handleDelete = async (reason?: string) => {
    try {
      await remove.mutateAsync({ id: Number(id), reason })
      toast.success('Uang Muka pelanggan berhasil dihapus.')
      setDeleteOpen(false)
      closeRecordTab(window.location.pathname, '/sales/customer-deposits')
    } catch (deleteError) { toast.error(getApiErrorMessage(deleteError, 'Gagal menghapus uang muka pelanggan.')) }
  }

  const actions: DocumentActionButton[] = []
  if (canAllocate) {
    actions.push({ id: 'allocate', label: 'Alokasikan ke Faktur', variant: 'primary', onClick: () => setAllocateOpen(true) })
  }
  if (hasRemaining && can('sales.deposits.refund')) {
    actions.push({ id: 'refund', label: 'Refund Sisa', variant: 'secondary', onClick: () => setRefundOpen(true) })
  }
  if (!isCreate && deposit && can('sales.deposits.print')) {
    actions.push({ id: 'print', label: 'Cetak', variant: 'neutral', onClick: () => setPrintOpen(true) })
  }
  if (!isCreate && canChange(deposit?.status)) {
    if (deposit?.status !== 'draft' && !editing && can('sales.deposits.edit')) {
      actions.push({ id: 'edit', label: 'Edit', variant: 'secondary', onClick: () => setEditing(true) })
    }
    if (can('sales.deposits.delete')) actions.push({ id: 'delete', label: 'Hapus', variant: 'destructive', onClick: () => setDeleteOpen(true) })
  }
  if (editing) {
    actions.push({ id: 'cancel_edit', label: 'Batal Edit', variant: 'neutral', onClick: () => setEditing(false) })
  }
  if (isEditable && can(isCreate ? 'sales.deposits.create' : 'sales.deposits.edit')) {
    actions.push({ id: 'save', label: 'Simpan & Tutup', variant: 'secondary', onClick: saveAndClose, isLoading: isSubmitting })
  }
  if (!isCreate) {
    if (deposit?.status === 'draft' && can('sales.deposits.approve')) {
      actions.push({ id: 'post', label: 'Post', variant: 'primary', onClick: () => void handlePost(), isLoading: post.isPending })
    }
    if (deposit?.status === 'posted' && can('sales.deposits.delete')) {
      actions.push({ id: 'void', label: 'Void', variant: 'destructive', onClick: () => setVoidOpen(true) })
    }
  }

  if (!isCreate && isLoading) {
    return (
      <FormLayout title="Uang Muka Pelanggan" breadcrumb={[{ label: 'Penjualan' }, { label: 'Uang Muka Pelanggan', path: '/sales/customer-deposits' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Uang Muka Pelanggan' : 'Uang Muka Pelanggan'}
        documentNumber={deposit?.number}
        status={status}
        breadcrumb={[
          { label: 'Penjualan' },
          { label: 'Uang Muka Pelanggan', path: '/sales/customer-deposits' },
          { label: isCreate ? 'Buat Uang Muka' : (deposit?.number ?? '') },
        ]}
        headerActions={
          <>
            <RecordNavButtons {...navProps} isBusy={isSubmitting} />
            <DocumentHistoryButton documentType="customer_deposit" documentId={id} />
            <DocumentActionBar placement="header" documentStatus={status} documentNumber={deposit?.number} actions={actions} />
          </>
        }
      >
        <div className="space-y-3">
          <FormSection title="Informasi Uang Muka">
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
                selectedOptions={deposit?.customer ? [{ value: deposit.customer.id, label: deposit.customer.name }] : []}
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
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Akun Kas/Bank <span className="text-red-500">*</span>
              </Label>
              <SearchableSelect cacheKey="coa"
                value={watch('cash_bank_account_id') ?? null}
                onChange={(v) => setValue('cash_bank_account_id', v as number)}
                onSearch={coaApi.search}
                placeholder="Pilih akun..."
                disabled={!isEditable}
                error={errors.cash_bank_account_id?.message}
                selectedOptions={deposit?.cash_bank_account ? [{ value: deposit.cash_bank_account.id, label: deposit.cash_bank_account.name, sublabel: deposit.cash_bank_account.code }] : []}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Jumlah <span className="text-red-500">*</span>
              </Label>
              <Input
                {...register('amount', { valueAsNumber: true })}
                type="number"
                min={0}
                disabled={!isEditable}
                className={cn('h-9 text-[13px] text-right tabular-nums', fieldErrorClass(errors.amount))}
                placeholder="0"
              />
              <FieldError message={errors.amount?.message} />
            </div>

            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Catatan</Label>
              <Textarea {...register('notes')} disabled={!isEditable} placeholder="Catatan..." className={cn('resize-none text-[13px]', fieldErrorClass(errors.notes))} rows={2} />
              <FieldError message={errors.notes?.message} />
            </div>
          </FormSection>

          {deposit && (
            <div className="rounded-lg border border-[#d9e2e5] bg-white p-4">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Ringkasan Alokasi</p>
              <div className="space-y-1 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Total Uang Muka</span>
                  <span className="tabular-nums font-medium">{formatCurrency(deposit.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Terpakai</span>
                  <span className="tabular-nums text-[#991B1B]">{formatCurrency(deposit.allocated_amount)}</span>
                </div>
                {refundedTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Direfund</span>
                    <span className="tabular-nums text-[#991B1B]">{formatCurrency(refundedTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#d9e2e5] pt-1 font-semibold">
                  <span>Sisa</span>
                  <span className="tabular-nums text-[#065F46]">{formatCurrency(deposit.remaining_amount)}</span>
                </div>
              </div>
            </div>
          )}

          {!isCreate && deposit && (
            <DepositUsageSection
              documentWord="faktur"
              allocations={deposit.allocations ?? []}
              refunds={deposit.refunds ?? []}
              canCancelAllocation={can('sales.deposits.approve')}
              canCancelRefund={can('sales.deposits.refund')}
              onCancelAllocation={(allocationId, reason) => voidAllocation.mutateAsync({ id: deposit.id, allocationId, reason })}
              onCancelRefund={(refundId, reason) => voidRefund.mutateAsync({ id: deposit.id, refundId, reason })}
            />
          )}
        </div>
      </FormLayout>

      <DeleteDocumentDialog isOpen={isDeleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={(reason) => void handleDelete(reason)} documentNumber={deposit?.number ?? ''} hasEffects={!['draft'].includes(deposit?.status ?? 'draft')} isLoading={remove.isPending} />
      <VoidConfirmDialog
        isOpen={isVoidOpen}
        onClose={() => setVoidOpen(false)}
        onConfirm={(reason) => void handleVoid(reason)}
        documentNumber={deposit?.number ?? ''}
        isLoading={voidDep.isPending}
      />
      {deposit && (
        <DepositAllocationDialog
          mode="deposit"
          open={allocateOpen}
          onClose={() => setAllocateOpen(false)}
          deposit={{ id: deposit.id, number: deposit.number, date: deposit.date, customer_id: deposit.customer_id, remaining_amount: Number(deposit.remaining_amount) }}
        />
      )}
      {deposit && (
        <DepositRefundDialog
          open={refundOpen}
          onClose={() => setRefundOpen(false)}
          direction="out"
          deposit={{ number: deposit.number, date: deposit.date, remaining_amount: Number(deposit.remaining_amount), cash_bank_account_id: deposit.cash_bank_account_id, cash_bank_account: deposit.cash_bank_account }}
          onSubmit={(payload) => refund.mutateAsync({ id: deposit.id, payload })}
        />
      )}
      <DocumentPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} data={deposit ? customerDepositPrint(deposit) : null} defaultPaper="half-a4" />
    </>
  )
}
