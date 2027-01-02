import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import type { Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useParams, useSearchParams } from 'react-router-dom'
import { FormLayout } from '@/components/shared/layout/FormLayout'
import { FormSection } from '@/components/shared/form/FormSection'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { FieldError } from '@/components/shared/form/FieldError'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { useEditLock } from '@/hooks/useEditLock'
import { usePermission } from '@/hooks/usePermission'
import { useUnsavedFormTracker } from '@/hooks/useUnsavedFormTracker'
import { cn, fieldErrorClass, formatCurrency, formatDate, toDateInputValue, todayInputValue } from '@/lib/utils'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { useOBStatus } from '@/modules/opening-balance/hooks/useOpeningBalance'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { departemenApi } from '@/modules/master-data/services/departemenApi'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { proyekApi } from '@/modules/master-data/services/proyekApi'
import { fixedAssetCategoryApi } from '../services/fixedAssetCategoryApi'
import { useFixedAssetCategories } from '../hooks/useFixedAssetCategories'
import { useFixedAsset } from '../hooks/useFixedAssetList'
import { usePendingAssetPurchases } from '../hooks/usePendingAssetPurchases'
import { useFixedAssetMutations } from '../hooks/useFixedAssetMutations'
import {
  capitalizeFixedAssetSchema,
  disposeFixedAssetSchema,
  fixedAssetSchema,
  type CapitalizeFixedAssetFormValues,
  type DisposeFixedAssetFormValues,
  type FixedAssetFormValues,
} from '../schemas/fixedAssetSchema'
import type { FixedAsset, FixedAssetStatus, PendingAssetPurchase } from '../types/fixedAsset.types'
import { fixedAssetApi } from '../services/fixedAssetApi'
import { RecordNavButtons } from '@/components/shared/form/RecordNavButtons'
import { useRecordFormNavigation } from '@/hooks/useRecordFormNavigation'

function HistoryEmpty({ message }: { message: string }) {
  return <p className="text-[12px] text-[#94a3b8]">{message}</p>
}

function JournalRef({ id, number }: { id?: number | null; number?: string | null }) {
  if (!id && !number) return <span className="text-[#94a3b8]">-</span>
  return <span className="tabular-nums text-[#24323a]">{number ?? `Jurnal #${id}`}</span>
}

const STATUS_LABEL: Record<FixedAssetStatus, string> = {
  draft: 'Draft',
  capitalized: 'Dikapitalisasi',
  active: 'Aktif',
  fully_depreciated: 'Terdepresiasi Penuh',
  partially_disposed: 'Pelepasan Sebagian',
  disposed: 'Disposed',
}

function statusClass(status: FixedAssetStatus) {
  if (status === 'active') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'draft') return 'border-slate-200 bg-slate-50 text-slate-700'
  if (status === 'capitalized') return 'border-blue-200 bg-blue-50 text-blue-700'
  if (status === 'disposed' || status === 'partially_disposed') return 'border-red-200 bg-red-50 text-red-700'
  return 'border-amber-200 bg-amber-50 text-amber-700'
}

function StatusBadge({ status }: { status: FixedAssetStatus }) {
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', statusClass(status))}>
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}

/** Tahun dan bulan (0-11) dari string 'YYYY-MM-DD', atau null kalau bukan tanggal. */
function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null

  return { year: Number(match[1]), month: Number(match[2]) - 1 }
}

/**
 * Estimasi akumulasi penyusutan aset warisan per tanggal saldo awal.
 *
 * Cermin dari `OpeningAccumulatedDepreciation` di backend
 * (app/Modules/FixedAssets/Support/) — kedua sisi HARUS memberi angka yang
 * sama, karena yang ditampilkan di sini adalah angka yang akan dibukukan
 * jurnal pembuka kalau user membiarkannya.
 *
 * Penyusutan dimulai satu bulan setelah tanggal mulai pakai, dan bulan yang
 * dihitung berhenti tepat sebelum bulan tanggal saldo awal — bulan itu sendiri
 * sudah masuk jadwal penyusutan ke depan.
 */
function estimateOpeningAccumulated(input: {
  cost: number
  salvage: number
  lifeYears: number | null
  serviceStartDate: string
  openingDate: string
}): { months: number; monthly: number; amount: number } | null {
  const { cost, salvage, lifeYears, serviceStartDate, openingDate } = input

  if (!lifeYears || lifeYears <= 0 || !serviceStartDate || !openingDate) return null

  // Tahun/bulan diambil dari teksnya, bukan lewat `new Date(...)`: string
  // 'YYYY-MM-DD' diparse sebagai tengah malam UTC, lalu `getMonth()` membacanya
  // di zona waktu lokal — di zona negatif, tanggal 1 mundur ke bulan sebelumnya
  // dan seluruh estimasi meleset satu bulan.
  const start = parseYearMonth(serviceStartDate)
  const opening = parseYearMonth(openingDate)
  if (start === null || opening === null) return null

  // Bulan penyusutan pertama = bulan setelah tanggal mulai pakai.
  const firstPeriodIndex = start.year * 12 + start.month + 1
  const openingMonthIndex = opening.year * 12 + opening.month
  const months = Math.max(0, openingMonthIndex - firstPeriodIndex)

  const basis = Math.round((cost - Math.min(salvage, cost)) * 100) / 100
  if (basis <= 0) return { months, monthly: 0, amount: 0 }

  const monthly = basis / (lifeYears * 12)

  return {
    months,
    monthly: Math.round(monthly * 100) / 100,
    amount: Math.round(Math.min(monthly * months, basis) * 100) / 100,
  }
}

function mapAssetToForm(asset?: FixedAsset | null): FixedAssetFormValues {
  return {
    name: asset?.name ?? '',
    description: asset?.description ?? '',
    fixed_asset_category_id: asset?.fixed_asset_category_id ?? 0,
    acquisition_date: toDateInputValue(asset?.acquisition_date) || todayInputValue(),
    acquisition_cost: Number(asset?.acquisition_cost ?? 0),
    service_start_date: toDateInputValue(asset?.service_start_date),
    useful_life_years: asset?.useful_life_years ?? null,
    quantity: asset?.quantity ? Number(asset.quantity) : 1,
    salvage_value: asset?.salvage_value ? Number(asset.salvage_value) : 0,
    accumulated_depreciation: asset?.accumulated_depreciation ? Number(asset.accumulated_depreciation) : 0,
    department_id: asset?.department_id ?? null,
    project_id: asset?.project_id ?? null,
    source_type: asset?.source_type ?? '',
    source_id: asset?.source_id ?? null,
  }
}

/** Kartu baru yang dibuat dari baris Faktur Pembelian. */
function mapPurchaseToForm(purchase: PendingAssetPurchase): FixedAssetFormValues {
  return {
    ...mapAssetToForm(),
    name: purchase.description ?? '',
    fixed_asset_category_id: purchase.category?.id ?? 0,
    acquisition_date: purchase.bill_date,
    acquisition_cost: purchase.available_amount,
    quantity: purchase.quantity,
    department_id: purchase.department_id,
    project_id: purchase.project_id,
    source_type: 'vendor_bill',
    source_id: purchase.vendor_bill_id,
    source_line_id: purchase.line_id,
  }
}

const SOURCE_LABEL: Record<string, string> = {
  vendor_bill: 'Faktur Pembelian',
  purchase_invoice: 'Faktur Pembelian',
  opening_import: 'Saldo awal',
}

function sourceText(record: { source_type?: string | null; source_id?: number | null }) {
  if (!record.source_type) return '-'
  return `${SOURCE_LABEL[record.source_type] ?? record.source_type}${record.source_id ? ` #${record.source_id}` : ''}`
}

function cleanForm(values: FixedAssetFormValues): FixedAssetFormValues {
  return {
    ...values,
    description: values.description || null,
    service_start_date: values.service_start_date || null,
    source_type: values.source_type || null,
    source_id: values.source_id ?? null,
    department_id: values.department_id ?? null,
    project_id: values.project_id ?? null,
    useful_life_years: values.useful_life_years ?? null,
    salvage_value: values.salvage_value ?? null,
    accumulated_depreciation: values.accumulated_depreciation ?? null,
    quantity: values.quantity ?? null,
  }
}

export default function FixedAssetFormPage() {
  const { id } = useParams()
  const purchaseLine = useSearchParams()[0].get('line')
  // `/fixed-assets/create` dan `/fixed-assets/:id` merender komponen yang sama,
  // dan React Router tidak me-remount otomatis saat berpindah di antara keduanya (hanya
  // param yang berubah) — tanpa `key` di sini, state react-hook-form dari record yang
  // sebelumnya dibuka akan "bocor" ke tab form kosong lain. `key` memaksa instance baru
  // setiap kali id record (atau mode create) berubah.
  return <FixedAssetFormPageContent key={id ?? `create-${purchaseLine ?? ''}`} />
}

function FixedAssetFormPageContent() {
  const { id } = useParams()
  const isCreate = !id
  const assetId = id ? Number(id) : undefined
  const { toast } = useToast()
  const { can } = usePermission()
  const { data, isLoading } = useFixedAsset(assetId)
  const asset = data?.data
  const mutations = useFixedAssetMutations()
  const [capitalizeOpen, setCapitalizeOpen] = useState(false)
  const [disposeOpen, setDisposeOpen] = useState(false)

  const status = asset?.status ?? 'draft'
  // Dibuka dari "Buat Kartu Aset": isian awalnya dari baris Faktur Pembelian itu.
  const purchaseLineId = Number(useSearchParams()[0].get('line')) || null
  const { data: pendingPurchases = [], isLoading: isPurchaseLoading } = usePendingAssetPurchases({
    enabled: isCreate ? purchaseLineId !== null : status === 'draft',
  })
  const purchase = isCreate ? pendingPurchases.find((item) => item.line_id === purchaseLineId) : undefined
  /** Baris faktur yang sudah ditunjuk kartu draf ini. */
  const linkedPurchase = pendingPurchases.find((item) => item.draft_assets.some((card) => card.id === assetId))

  const formValues = useMemo(() => (purchase ? mapPurchaseToForm(purchase) : mapAssetToForm(asset)), [asset, purchase])
  const hasPostedDepreciation = (asset?.schedules ?? []).some((schedule) => schedule.status === 'posted')
  const { lockedBy } = useEditLock()
  const isEditable = isCreate || (!hasPostedDepreciation && !['disposed', 'partially_disposed', 'fully_depreciated'].includes(status))
  const isFinancialLocked = !isCreate && ['capitalized', 'active'].includes(status)
  const isOpeningAsset = asset?.source_type === 'opening_import'
  // Aset saldo awal TIDAK boleh dikapitalisasi manual: harga perolehannya sudah
  // dibukukan jurnal saldo awal, jadi kapitalisasi normal akan membukukannya
  // dua kali. Backend menolaknya (FIXED_ASSET_OPENING_NOT_CAPITALIZABLE);
  // tombolnya disembunyikan supaya user tidak menabraknya lebih dulu. Nilai aset
  // ini masuk buku besar lewat impor saldo awal, seperti akun lain.
  const canCapitalize = !isCreate && status === 'draft' && !isOpeningAsset
  const canDispose = !isCreate && ['active', 'capitalized', 'partially_disposed', 'fully_depreciated'].includes(status)

  /**
   * Penandaan "aset saldo awal" ditawarkan selama neraca pembukanya belum
   * ditutup ke ekuitas. Setelah ditutup, aset yang dicentang sebagai saldo awal
   * akan menggantung: nilainya tidak pernah dibukukan karena berkas saldo
   * awalnya sudah selesai.
   *
   * `isSuccess` wajib dicek: user tanpa izin `opening_balance.view` mendapat
   * query gagal, dan `data` undefined tidak boleh diartikan "boleh".
   */
  const { data: obStatus, isSuccess: obStatusLoaded } = useOBStatus()
  const canMarkAsOpening = isCreate && !purchaseLineId && obStatusLoaded && !(obStatus?.data.is_complete ?? false)

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FixedAssetFormValues>({
    resolver: zodResolver(fixedAssetSchema) as unknown as Resolver<FixedAssetFormValues>,
    values: formValues,
  })

  // `source_type` tidak punya input sendiri — centang di bawah yang menyetelnya.
  const markAsOpening = watch('source_type') === 'opening_import'

  /*
   * Akumulasi penyusutan aset saldo awal dihitungkan sistem, bukan diketik
   * manual — tapi angkanya tetap boleh ditimpa. Pembukuan lama klien belum
   * tentu garis lurus (saldo menurun, penyusutan yang sempat dihentikan,
   * revaluasi), dan angka di neraca merekalah yang benar, bukan rumus kita.
   *
   * Backend memakai aturan yang sama: kolom yang dikirim kosong berarti
   * "hitungkan", dan hitungannya baru final saat batch saldo awal diposting —
   * di situ tanggalnya sudah pasti. Yang ditampilkan di sini perkiraan dengan
   * tanggal batch yang sedang berjalan.
   */
  const accumulatedTouched = useRef(false)
  const { data: categoriesResponse } = useFixedAssetCategories()
  const categoryId = watch('fixed_asset_category_id')
  const usefulLifeYears = watch('useful_life_years')
  const acquisitionCost = watch('acquisition_cost')
  const salvageValue = watch('salvage_value')
  const serviceStartDate = watch('service_start_date')
  const acquisitionDate = watch('acquisition_date')

  const selectedCategory = useMemo(
    () => (categoriesResponse?.data ?? []).find((category) => category.id === Number(categoryId)) ?? null,
    [categoriesResponse, categoryId],
  )

  const openingEstimate = useMemo(() => {
    if (!markAsOpening) return null

    return estimateOpeningAccumulated({
      cost: Number(acquisitionCost ?? 0),
      salvage: Number(salvageValue ?? 0),
      lifeYears: Number(usefulLifeYears ?? 0) || selectedCategory?.default_useful_life_years || null,
      serviceStartDate: serviceStartDate || acquisitionDate || '',
      openingDate: obStatus?.data.opening_date ?? todayInputValue(),
    })
  }, [
    markAsOpening,
    acquisitionCost,
    salvageValue,
    usefulLifeYears,
    selectedCategory,
    serviceStartDate,
    acquisitionDate,
    obStatus,
  ])

  useEffect(() => {
    if (!markAsOpening || accumulatedTouched.current || openingEstimate === null) return

    setValue('accumulated_depreciation', openingEstimate.amount)
  }, [markAsOpening, openingEstimate, setValue])

  // Halaman ini tidak memakai `usePersistentFormDraft`, jadi pelacaknya dipasang
  // langsung — tanpa ini, Tutup Database/Keluar tidak tahu ada isian di sini.
  // Hanya form utama: dialog Kapitalisasi/Pelepasan bersifat modal, tidak bisa
  // ditinggalkan terbuka sambil membuka menu pengguna.
  useUnsavedFormTracker({ control, enabled: isEditable })

  const capitalizeForm = useForm<CapitalizeFixedAssetFormValues>({
    resolver: zodResolver(capitalizeFixedAssetSchema) as unknown as Resolver<CapitalizeFixedAssetFormValues>,
    defaultValues: {
      capitalization_date: todayInputValue(),
      purchase: '',
      vendor_id: null,
    },
  })
  const selectedPurchase = capitalizeForm.watch('purchase')

  const openCapitalize = () => {
    capitalizeForm.reset({
      capitalization_date: toDateInputValue(asset?.acquisition_date) || todayInputValue(),
      // Tanpa pembelian yang menunggu, tidak ada yang perlu dipilih.
      purchase: linkedPurchase ? String(linkedPurchase.line_id) : pendingPurchases.length === 0 ? 'none' : '',
      vendor_id: null,
    })
    setCapitalizeOpen(true)
  }

  const disposeForm = useForm<DisposeFixedAssetFormValues>({
    resolver: zodResolver(disposeFixedAssetSchema) as unknown as Resolver<DisposeFixedAssetFormValues>,
    defaultValues: {
      disposal_date: todayInputValue(),
      disposal_type: 'sale',
      disposed_quantity: 1,
      proceeds_amount: null,
      cash_bank_account_id: null,
      receivable_account_id: null,
    },
  })

  const disposedQuantityValue = disposeForm.watch('disposed_quantity')
  const proceedsAmountValue = disposeForm.watch('proceeds_amount')

  useEffect(() => {
    if (!disposeOpen || !asset) return

    disposeForm.reset({
      disposal_date: todayInputValue(),
      disposal_type: 'sale',
      disposed_quantity: 1,
      proceeds_amount: null,
      cash_bank_account_id: null,
      receivable_account_id: null,
    })
  }, [asset, disposeOpen, disposeForm])

  const disposalPreview = useMemo(() => {
    const disposedQuantity = Number(disposedQuantityValue ?? asset?.remaining_quantity ?? asset?.quantity ?? 0)
    const proceedsAmount = Number(proceedsAmountValue ?? 0)
    const remainingQuantity = Number(asset?.remaining_quantity ?? asset?.quantity ?? 0)

    if (!asset || remainingQuantity <= 0 || disposedQuantity <= 0) return null

    const ratio = Math.min(disposedQuantity / remainingQuantity, 1)
    const cost = Number(asset.acquisition_cost ?? 0) * ratio
    const accumulated = Number(asset.accumulated_depreciation ?? 0) * ratio
    const netBookValue = cost - accumulated

    return {
      cost,
      accumulated,
      netBookValue,
      gainLoss: proceedsAmount - netBookValue,
    }
  }, [asset, disposedQuantityValue, proceedsAmountValue])


  // Catatan: form ini dikendalikan lewat prop `values` RHF (bukan `reset`), sehingga
  // setiap perubahan `formValues` menyinkronkan ulang isian dari server. Draft
  // localStorage akan terus ditimpa oleh sinkronisasi itu, jadi sengaja tidak dipakai
  // di sini sampai form dipindah ke pola `reset`.

  const { saveAndClose, saveThenRun, navProps } = useRecordFormNavigation<FixedAssetFormValues>({
    id,
    basePath: '/fixed-assets',
    createLabel: 'Aset Baru',
    sequenceQueryKey: ['fixed-assets', 'adjacent'],
    fetchAdjacent: async (recordId) => (await fixedAssetApi.adjacent(recordId)).data,
    handleSubmit,
    save: async (values, creating) => {
      const payload = cleanForm(values)

      // Angka hasil hitungan sistem yang tidak disentuh user sengaja dikirim
      // sebagai null, bukan sebagai angkanya. Perkiraan di layar memakai
      // tanggal batch yang ada SEKARANG; kalau batchnya belum dibuat atau
      // tanggalnya masih berubah, angka itu keburu basi. Null berarti
      // "hitungkan saat posting", ketika tanggalnya sudah pasti.
      if (payload.source_type === 'opening_import' && !accumulatedTouched.current) {
        payload.accumulated_depreciation = null
      }
      if (creating) await mutations.create.mutateAsync(payload)
      else if (assetId) await mutations.update.mutateAsync({ id: assetId, payload })
    },
    successMessage: (creating) => (creating ? 'Aset tetap berhasil dibuat.' : 'Aset tetap berhasil diperbarui.'),
    onError: (error) => {
      // Tandai field penyebab dari backend supaya user tahu isian mana yang salah,
      // bukan hanya toast generik "Gagal menyimpan".
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan aset tetap.'))
    },
    canSave: isEditable,
  })

  const handleCapitalize = async ({ capitalization_date, purchase: source, vendor_id }: CapitalizeFixedAssetFormValues) => {
    if (!assetId) return
    try {
      await mutations.capitalize.mutateAsync({
        id: assetId,
        payload: source === 'none'
          ? { capitalization_date, vendor_id }
          : { capitalization_date, source_line_id: Number(source) },
      })
      toast.success('Aset tetap berhasil dikapitalisasi.')
      setCapitalizeOpen(false)
    } catch (error) {
      applyApiValidationErrors(error, capitalizeForm.setError)
      toast.error(getApiErrorMessage(error, 'Gagal kapitalisasi aset tetap.'))
    }
  }

  const handleDispose = async (values: DisposeFixedAssetFormValues) => {
    if (!assetId) return
    try {
      await mutations.dispose.mutateAsync({ id: assetId, payload: values })
      toast.success('Aset tetap berhasil dilepas.')
      setDisposeOpen(false)
    } catch (error) {
      applyApiValidationErrors(error, disposeForm.setError)
      toast.error(getApiErrorMessage(error, 'Gagal melepas aset tetap.'))
    }
  }

  if ((!isCreate && isLoading) || (isCreate && isPurchaseLoading)) {
    return (
      <FormLayout title="Aset Tetap" breadcrumb={[{ label: 'Aset Tetap', path: '/fixed-assets' }, { label: 'Memuat...' }]}>
        <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat data...</div>
      </FormLayout>
    )
  }

  const formCategory = asset?.category ?? purchase?.category
  const neverDepreciates = ['none', 'impairment_only'].includes(asset?.depreciation_type ?? '')

  const headerActions = (
    <>
      <StatusBadge status={status} />
      <RecordNavButtons {...navProps} isBusy={isSubmitting} />
      {isEditable && !lockedBy && can(isCreate ? 'fixed_assets.assets.create' : 'fixed_assets.assets.edit') && (
        <Button type="button" variant="outline" className="h-8 px-4 text-[13px]" disabled={isSubmitting || mutations.create.isPending || mutations.update.isPending} onClick={saveAndClose}>
          {isSubmitting ? 'Menyimpan...' : 'Simpan & Tutup'}
        </Button>
      )}
      {canCapitalize && !lockedBy && (
        <PermissionGuard permission="fixed_assets.assets.approve">
          <Button type="button" className="h-8 bg-[#e39774] px-4 text-[13px] hover:bg-[#d4845e]" onClick={openCapitalize}>
            Kapitalisasi
          </Button>
        </PermissionGuard>
      )}
      {canDispose && !lockedBy && (
        <PermissionGuard permission="fixed_assets.disposal.approve">
          <Button type="button" variant="outline" className="h-8 border-red-200 px-4 text-[13px] text-red-700 hover:bg-red-50" onClick={() => setDisposeOpen(true)}>
            Pelepasan
          </Button>
        </PermissionGuard>
      )}
    </>
  )

  return (
    <>
      <FormLayout
        title={isCreate ? 'Buat Aset Tetap' : 'Aset Tetap'}
        documentNumber={asset?.asset_number ?? asset?.number}
        readOnly={!isEditable}
        readOnlyReason={hasPostedDepreciation
          ? 'Aset dengan penyusutan yang sudah diposting hanya dapat dilihat.'
          : 'Aset sudah dilepas/habis disusutkan sehingga hanya dapat dilihat.'}
        breadcrumb={[{ label: 'Aset Tetap', path: '/fixed-assets' }, { label: isCreate ? 'Buat Aset' : (asset?.asset_number ?? '') }]}
        headerActions={headerActions}
      >
        <div className="space-y-3">
          {isCreate && purchaseLineId !== null && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
              {purchase ? (
                <>
                  Isian diambil dari Faktur Pembelian <span className="font-semibold tabular-nums">{purchase.bill_number}</span>
                  {purchase.vendor_name ? ` · ${purchase.vendor_name}` : ''}. Nilainya belum termasuk PPN, karena PPN dicatat sebagai PPN Masukan.
                </>
              ) : (
                'Pembelian ini sudah menjadi kartu aset atau fakturnya dibatalkan. Kartu yang dibuat di sini tidak terhubung ke faktur.'
              )}
            </p>
          )}
          <FormSection title="Informasi Dasar">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nama <span className="text-red-500">*</span></Label>
              <Input {...register('name')} disabled={!isEditable} className={cn('h-9 text-[13px]', fieldErrorClass(errors.name))} />
              <FieldError message={errors.name?.message} />
            </div>
            <Controller
              control={control}
              name="fixed_asset_category_id"
              render={({ field }) => (
                <div className="flex flex-col gap-1">
                  <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Kategori <span className="text-red-500">*</span></Label>
                  <SearchableSelect cacheKey="fa-category"
                    value={field.value || null}
                    onChange={field.onChange}
                    onSearch={fixedAssetCategoryApi.search}
                    placeholder="Pilih kategori aset..."
                    disabled={!isEditable || isFinancialLocked}
                    error={errors.fixed_asset_category_id?.message}
                    selectedOptions={formCategory ? [{ value: formCategory.id, label: formCategory.name, sublabel: formCategory.code }] : []}
                  />
                </div>
              )}
            />
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Deskripsi</Label>
              <Textarea {...register('description')} disabled={!isEditable} rows={2} className={cn('resize-none text-[13px]', fieldErrorClass(errors.description))} />
              <FieldError message={errors.description?.message} />
            </div>
          </FormSection>

          <FormSection title="Perolehan">
            {isFinancialLocked && (
              <p className="md:col-span-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                Field finansial dikunci setelah kapitalisasi. Gunakan workflow koreksi/penyesuaian bila perlu mengubah nilai perolehan, kategori, atau umur manfaat.
              </p>
            )}
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Perolehan <span className="text-red-500">*</span></Label>
              <Input {...register('acquisition_date')} type="date" disabled={!isEditable || isFinancialLocked} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.acquisition_date))} />
              <FieldError message={errors.acquisition_date?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nilai Perolehan <span className="text-red-500">*</span></Label>
              <Input {...register('acquisition_cost')} type="number" min="0" disabled={!isEditable || isFinancialLocked} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.acquisition_cost))} />
              <FieldError message={errors.acquisition_cost?.message} />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Qty</Label>
              <Input {...register('quantity')} type="number" min="0" disabled={!isEditable || isFinancialLocked} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.quantity))} />
              <FieldError message={errors.quantity?.message} />
            </div>
            <Controller
              control={control}
              name="department_id"
              render={({ field }) => (
                <div className="flex flex-col gap-1">
                  <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Departemen</Label>
                  <SearchableSelect cacheKey="department" value={field.value ?? null} onChange={field.onChange} onSearch={departemenApi.search} placeholder="Pilih departemen..." disabled={!isEditable} error={errors.department_id?.message} selectedOptions={asset?.department ? [{ value: asset.department.id, label: asset.department.name, sublabel: asset.department.code ?? undefined }] : []} />
                </div>
              )}
            />
            <Controller
              control={control}
              name="project_id"
              render={({ field }) => (
                <div className="flex flex-col gap-1">
                  <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Proyek</Label>
                  <SearchableSelect cacheKey="project" value={field.value ?? null} onChange={field.onChange} onSearch={proyekApi.search} placeholder="Pilih proyek..." disabled={!isEditable} error={errors.project_id?.message} selectedOptions={asset?.project ? [{ value: asset.project.id, label: asset.project.name, sublabel: asset.project.code ?? undefined }] : []} />
                </div>
              )}
            />
          </FormSection>

          <FormSection title="Penyusutan">
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Mulai Pakai</Label>
              <Input {...register('service_start_date')} type="date" disabled={!isEditable || isFinancialLocked} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.service_start_date))} />
              <FieldError message={errors.service_start_date?.message} />
              <p className="text-[11px] text-[#64748b]">Penyusutan dimulai bulan berikutnya. Kosong berarti tidak disusutkan.</p>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Umur Manfaat</Label>
              <Input {...register('useful_life_years')} type="number" min="1" max="50" step="1" disabled={!isEditable || isFinancialLocked} placeholder="Ikut kategori" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.useful_life_years))} />
              <FieldError message={errors.useful_life_years?.message} />
              <p className="text-[11px] text-[#64748b]">Umur menurut pembukuan. Umur menurut pajak diatur di PPh Badan.</p>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nilai Residu</Label>
              <Input {...register('salvage_value')} type="number" min="0" disabled={!isEditable || isFinancialLocked} className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.salvage_value))} />
              <FieldError message={errors.salvage_value?.message} />
            </div>

            {canMarkAsOpening && (
              <div className="flex flex-col gap-2 rounded-lg border border-dashed border-[#d9e2e5] bg-[#f8fbfc] p-3 md:col-span-2">
                <label className="flex cursor-pointer items-start gap-2 text-[13px] text-[#334155]">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={markAsOpening}
                    onChange={(event) => {
                      const checked = event.target.checked
                      setValue('source_type', checked ? 'opening_import' : '')
                      // Mencentang ulang berarti minta dihitungkan lagi dari awal.
                      accumulatedTouched.current = false
                      if (!checked) setValue('accumulated_depreciation', 0)
                    }}
                  />
                  <span>
                    <span className="font-medium">Aset saldo awal</span> — sudah dimiliki sebelum perusahaan memakai
                    aplikasi ini, dan sudah menyusut di pembukuan sebelumnya.
                  </span>
                </label>

                {markAsOpening && (
                  <div className="flex flex-col gap-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                      Akumulasi Penyusutan s/d Tanggal Saldo Awal
                    </Label>
                    <Input
                      {...register('accumulated_depreciation', {
                        onChange: () => {
                          accumulatedTouched.current = true
                        },
                      })}
                      type="number"
                      min="0"
                      className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.accumulated_depreciation))}
                    />
                    <FieldError message={errors.accumulated_depreciation?.message} />
                    {openingEstimate !== null && (
                      <div className="flex items-start justify-between gap-2 rounded-md border border-[#d9e2e5] bg-white px-2.5 py-2">
                        <p className="text-[11px] text-[#64748b]">
                          Dihitung sistem:{' '}
                          <span className="tabular-nums text-[#24323a]">
                            {openingEstimate.months} bulan × {formatCurrency(openingEstimate.monthly)}
                          </span>{' '}
                          ={' '}
                          <span className="font-semibold tabular-nums text-[#24323a]">
                            {formatCurrency(openingEstimate.amount)}
                          </span>
                          <br />
                          Garis lurus sampai{' '}
                          {obStatus ? formatDate(obStatus.data.opening_date) : 'tanggal saldo awal'}
                          . Angkanya dihitung ulang saat aset diaktifkan. Timpa kalau pembukuan lama
                          memakai metode lain.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-7 shrink-0 px-2 text-[11px]"
                          onClick={() => {
                            accumulatedTouched.current = false
                            setValue('accumulated_depreciation', openingEstimate.amount)
                          }}
                        >
                          Hitung ulang
                        </Button>
                      </div>
                    )}
                    <p className="text-[11px] text-[#64748b]">
                      Aset ini tidak dikapitalisasi manual. Ia aktif otomatis — beserta jadwal penyusutan sisa
                      umurnya — saat batch saldo awal diposting.
                    </p>
                  </div>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 md:col-span-2 md:grid-cols-3">
              <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akum Dep</p>
                <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(asset?.accumulated_depreciation)}</p>
              </div>
              <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nilai Buku</p>
                <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(asset?.net_book_value)}</p>
              </div>
              <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Mulai Dep</p>
                <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{asset?.first_depreciation_period ?? '-'}</p>
              </div>
            </div>
          </FormSection>

          <FormSection title="Status Saat Ini">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Status</span>
              <StatusBadge status={status} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Kapitalisasi</span>
              <span className="text-[13px] tabular-nums text-[#24323a]">{asset?.capitalized_at ? formatDate(asset.capitalized_at) : '-'}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pelepasan</span>
              <span className="text-[13px] tabular-nums text-[#24323a]">{asset?.disposed_at ? formatDate(asset.disposed_at) : '-'}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Sisa Qty</span>
              <span className="text-[13px] tabular-nums text-[#24323a]">{asset?.remaining_quantity ?? '-'}</span>
            </div>
          </FormSection>

          {!isCreate && asset && (
            <FormSection title="Riwayat Asset">
              <div className="space-y-2 md:col-span-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akuisisi</p>
                  {(asset.acquisitions?.length ?? 0) === 0 ? (
                    <HistoryEmpty message="Belum ada riwayat akuisisi." />
                  ) : (
                    <div className="mt-2 overflow-x-auto rounded-lg border border-[#d9e2e5]">
                      <table className="w-full text-[12px]">
                        <thead>
                          <tr className="bg-[#f8fbfc] text-left text-[#64748b]">
                            <th className="px-3 py-2 font-semibold">Tanggal</th>
                            <th className="px-3 py-2 font-semibold">Source</th>
                            <th className="px-3 py-2 text-right font-semibold">Qty</th>
                            <th className="px-3 py-2 text-right font-semibold">Amount</th>
                            <th className="px-3 py-2 text-right font-semibold">Capitalized</th>
                            <th className="px-3 py-2 font-semibold">Jurnal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {asset.acquisitions?.map((record) => (
                            <tr key={record.id} className="border-t border-[#eef2f6]">
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.acquisition_date ? formatDate(record.acquisition_date) : '-'}</td>
                              <td className="px-3 py-2 text-[#24323a]">{sourceText(record)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{record.quantity ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.amount)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.capitalized_amount)}</td>
                              <td className="px-3 py-2"><JournalRef id={record.journal_entry_id} number={record.journal_entry?.journal_number} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jadwal Penyusutan</p>
                  {(asset.schedules?.length ?? 0) === 0 ? (
                    <HistoryEmpty message="Belum ada jadwal penyusutan/amortisasi." />
                  ) : (
                    <div className="mt-2 overflow-x-auto rounded-lg border border-[#d9e2e5]">
                      <table className="w-full text-[12px]">
                        <thead>
                          <tr className="bg-[#f8fbfc] text-left text-[#64748b]">
                            <th className="px-3 py-2 font-semibold">Periode</th>
                            <th className="px-3 py-2 font-semibold">Status</th>
                            <th className="px-3 py-2 text-right font-semibold">Penyusutan</th>
                            <th className="px-3 py-2 text-right font-semibold">Akumulasi</th>
                            <th className="px-3 py-2 text-right font-semibold">NBV</th>
                            <th className="px-3 py-2 font-semibold">Jurnal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {asset.schedules?.map((record) => (
                            <tr key={record.id} className="border-t border-[#eef2f6]">
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.period ?? '-'}</td>
                              <td className="px-3 py-2 text-[#24323a]">{record.status ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.depreciation_amount)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.accumulated_depreciation_after)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.net_book_value_after)}</td>
                              <td className="px-3 py-2"><JournalRef id={record.journal_entry_id} number={record.journal_entry?.journal_number} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pelepasan</p>
                  {(asset.disposals?.length ?? 0) === 0 ? (
                    <HistoryEmpty message="Belum ada riwayat pelepasan." />
                  ) : (
                    <div className="mt-2 overflow-x-auto rounded-lg border border-[#d9e2e5]">
                      <table className="w-full text-[12px]">
                        <thead>
                          <tr className="bg-[#f8fbfc] text-left text-[#64748b]">
                            <th className="px-3 py-2 font-semibold">Nomor</th>
                            <th className="px-3 py-2 font-semibold">Tanggal</th>
                            <th className="px-3 py-2 font-semibold">Tipe</th>
                            <th className="px-3 py-2 text-right font-semibold">Qty</th>
                            <th className="px-3 py-2 text-right font-semibold">NBV</th>
                            <th className="px-3 py-2 text-right font-semibold">Proceeds</th>
                            <th className="px-3 py-2 text-right font-semibold">Gain/Loss</th>
                          </tr>
                        </thead>
                        <tbody>
                          {asset.disposals?.map((record) => (
                            <tr key={record.id} className="border-t border-[#eef2f6]">
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.disposal_number ?? '-'}</td>
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.disposal_date ? formatDate(record.disposal_date) : '-'}</td>
                              <td className="px-3 py-2 text-[#24323a]">{record.disposal_type ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{record.disposed_quantity ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.disposal_net_book_value)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.proceeds_amount)}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.gain_loss_amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Transaksi</p>
                  {(asset.transactions?.length ?? 0) === 0 ? (
                    <HistoryEmpty message="Belum ada audit trail transaksi asset." />
                  ) : (
                    <div className="mt-2 overflow-x-auto rounded-lg border border-[#d9e2e5]">
                      <table className="w-full text-[12px]">
                        <thead>
                          <tr className="bg-[#f8fbfc] text-left text-[#64748b]">
                            <th className="px-3 py-2 font-semibold">Tanggal</th>
                            <th className="px-3 py-2 font-semibold">Tipe</th>
                            <th className="px-3 py-2 font-semibold">Periode</th>
                            <th className="px-3 py-2 text-right font-semibold">Qty</th>
                            <th className="px-3 py-2 text-right font-semibold">Amount</th>
                            <th className="px-3 py-2 font-semibold">Source</th>
                            <th className="px-3 py-2 font-semibold">Jurnal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {asset.transactions?.map((record) => (
                            <tr key={record.id} className="border-t border-[#eef2f6]">
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.transaction_date ? formatDate(record.transaction_date) : '-'}</td>
                              <td className="px-3 py-2 text-[#24323a]">{record.transaction_type ?? '-'}</td>
                              <td className="px-3 py-2 tabular-nums text-[#24323a]">{record.period ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{record.quantity ?? '-'}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-[#24323a]">{formatCurrency(record.amount)}</td>
                              <td className="px-3 py-2 text-[#24323a]">{sourceText(record)}</td>
                              <td className="px-3 py-2"><JournalRef id={record.journal_entry_id} number={record.journal_entry?.journal_number} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </FormSection>
          )}
        </div>
      </FormLayout>

      <Dialog open={capitalizeOpen} onOpenChange={setCapitalizeOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Kapitalisasi Aset</DialogTitle>
            <DialogDescription className="text-[13px] text-[#64748b]">Catat kartu ini sebagai aset di buku besar. Setelah itu nilai, kategori, dan umurnya terkunci.</DialogDescription>
          </DialogHeader>
          <form onSubmit={capitalizeForm.handleSubmit((values) => saveThenRun(() => void handleCapitalize(values), isEditable && can('fixed_assets.assets.edit')))} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Kapitalisasi</Label>
                <Input {...capitalizeForm.register('capitalization_date')} type="date" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(capitalizeForm.formState.errors.capitalization_date))} />
                <FieldError message={capitalizeForm.formState.errors.capitalization_date?.message} />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Nilai</span>
                <span className="flex h-9 items-center text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(acquisitionCost)}</span>
              </div>
              <div className="flex flex-col gap-1 md:col-span-2">
                <Label htmlFor="capitalize-purchase" className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Asal Pembelian</Label>
                <select id="capitalize-purchase" {...capitalizeForm.register('purchase')} disabled={Boolean(linkedPurchase)} className={cn('h-9 rounded-md border border-[#d9e2e5] bg-white px-2 text-[13px] text-[#24323a]', fieldErrorClass(capitalizeForm.formState.errors.purchase))}>
                  <option value="">Pilih asal pembelian...</option>
                  {pendingPurchases.map((item) => (
                    <option key={item.line_id} value={String(item.line_id)}>
                      {[item.bill_number, item.vendor_name, item.description, formatCurrency(item.remaining_amount)].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                  {!linkedPurchase && <option value="none">Tanpa Faktur Pembelian</option>}
                </select>
                <FieldError message={capitalizeForm.formState.errors.purchase?.message} />
              </div>
              {selectedPurchase === 'none' && (
                <>
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 md:col-span-2">
                    Nilai aset akan diambil dari akun perantara aset. Pakai pilihan ini hanya bila pembeliannya dicatat lewat
                    jurnal. Kalau belum dicatat sama sekali, buat dulu Faktur Pembelian dengan baris aset.
                  </p>
                  <Controller
                    control={capitalizeForm.control}
                    name="vendor_id"
                    render={({ field }) => (
                      <div className="flex flex-col gap-1 md:col-span-2">
                        <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Pemasok (boleh kosong)</Label>
                        <SearchableSelect cacheKey="contact" value={field.value ?? null} onChange={field.onChange} onSearch={(query) => kontakApi.search(query, 'supplier')} placeholder="Pilih pemasok..." error={capitalizeForm.formState.errors.vendor_id?.message} />
                      </div>
                    )}
                  />
                </>
              )}
              {!serviceStartDate && !neverDepreciates && (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 md:col-span-2">
                  Tanggal Mulai Pakai masih kosong, jadi aset ini tidak akan disusutkan, dan tanggalnya tidak bisa diisi
                  lagi setelah kapitalisasi. Kalau asetnya sudah dipakai, tutup dialog ini lalu isi tanggalnya dulu.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-8 text-[13px]" onClick={() => setCapitalizeOpen(false)}>Batal</Button>
              <Button type="submit" className="h-8 bg-[#e39774] text-[13px] hover:bg-[#d4845e]" disabled={mutations.capitalize.isPending}>
                {mutations.capitalize.isPending ? 'Memproses...' : 'Kapitalisasi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={disposeOpen} onOpenChange={setDisposeOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Pelepasan Aset</DialogTitle>
          </DialogHeader>
          <form onSubmit={disposeForm.handleSubmit(handleDispose)} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Tanggal Pelepasan <span className="text-red-500">*</span></Label>
                <Input {...disposeForm.register('disposal_date')} type="date" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(disposeForm.formState.errors.disposal_date))} />
                <FieldError message={disposeForm.formState.errors.disposal_date?.message} />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Jenis Pelepasan</Label>
                <select {...disposeForm.register('disposal_type')} className={cn('h-9 rounded-md border border-[#d9e2e5] bg-white px-2 text-[13px]', fieldErrorClass(disposeForm.formState.errors.disposal_type))}>
                  <option value="sale">Sale</option>
                  <option value="write_off">Write Off</option>
                  <option value="scrap">Scrap</option>
                  <option value="lost">Lost</option>
                </select>
                <FieldError message={disposeForm.formState.errors.disposal_type?.message} />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Qty Pelepasan <span className="text-red-500">*</span></Label>
                <Input {...disposeForm.register('disposed_quantity')} type="number" min="0.0001" step="0.0001" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(disposeForm.formState.errors.disposed_quantity))} />
                <FieldError message={disposeForm.formState.errors.disposed_quantity?.message} />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Proceeds</Label>
                <Input {...disposeForm.register('proceeds_amount')} type="number" min="0" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(disposeForm.formState.errors.proceeds_amount))} />
                <FieldError message={disposeForm.formState.errors.proceeds_amount?.message} />
              </div>
              <Controller
                control={disposeForm.control}
                name="cash_bank_account_id"
                render={({ field }) => (
                  <div className="flex flex-col gap-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akun Kas/Bank</Label>
                    <SearchableSelect cacheKey="coa" value={field.value ?? null} onChange={field.onChange} onSearch={coaApi.search} placeholder="Pilih akun..." error={disposeForm.formState.errors.cash_bank_account_id?.message} />
                  </div>
                )}
              />
              <Controller
                control={disposeForm.control}
                name="receivable_account_id"
                render={({ field }) => (
                  <div className="flex flex-col gap-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Akun Piutang</Label>
                    <SearchableSelect cacheKey="coa" value={field.value ?? null} onChange={field.onChange} onSearch={coaApi.search} placeholder="Pilih akun..." error={disposeForm.formState.errors.receivable_account_id?.message} />
                  </div>
                )}
              />
              {proceedsAmountValue ? (
                <p className="md:col-span-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-[12px] text-sky-800">
                  Isi tepat satu akun penerimaan jika proceeds diisi. Akun kas/bank dan piutang tidak boleh dipakai bersamaan.
                </p>
              ) : null}
              {disposalPreview ? (
                <div className="md:col-span-2 grid grid-cols-1 gap-2 md:grid-cols-4">
                  <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Cost</p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(disposalPreview.cost)}</p>
                  </div>
                  <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Accum Dep</p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(disposalPreview.accumulated)}</p>
                  </div>
                  <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">NBV</p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(disposalPreview.netBookValue)}</p>
                  </div>
                  <div className="rounded-lg border border-[#d9e2e5] bg-[#f8fbfc] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Gain/Loss</p>
                    <p className={cn('mt-1 text-[13px] font-semibold tabular-nums', disposalPreview.gainLoss >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                      {formatCurrency(disposalPreview.gainLoss)}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-8 text-[13px]" onClick={() => setDisposeOpen(false)}>Batal</Button>
              <Button type="submit" className="h-8 bg-red-600 text-[13px] hover:bg-red-700" disabled={mutations.dispose.isPending}>
                {mutations.dispose.isPending ? 'Memproses...' : 'Pelepasan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
