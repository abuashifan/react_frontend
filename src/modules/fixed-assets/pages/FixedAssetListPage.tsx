import { useMemo, useState } from 'react'
import { Plus, Upload } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { DataTable } from '@/components/shared/table/DataTable'
import { ListExportButton, type ExportColumn } from '@/components/shared/table/ListExportButton'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { useImportPresetStore } from '@/modules/imports/stores/useImportPresetStore'
import { fixedAssetCategoryApi } from '../services/fixedAssetCategoryApi'
import { PendingAssetPurchases } from '../components/PendingAssetPurchases'
import { useFixedAssetList } from '../hooks/useFixedAssetList'
import { fixedAssetApi } from '../services/fixedAssetApi'
import { toExcelDate, toExcelNumber } from '@/lib/exportXlsx'
import type { ColumnDef, PaginationState } from '@/components/shared/table/DataTable'
import type { FixedAsset, FixedAssetClass, FixedAssetStatus } from '../types/fixedAsset.types'

const STATUS_LABEL: Record<FixedAssetStatus, string> = {
  draft: 'Draft',
  capitalized: 'Dikapitalisasi',
  active: 'Aktif',
  fully_depreciated: 'Terdepresiasi',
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

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 *
 * Nominal dilewatkan `toExcelNumber()` karena kolom `decimal` aktiva tetap
 * bertipe `AmountValue` (`number | string | null`) -- string mentah akan masuk
 * Excel sebagai teks dan tidak bisa dijumlahkan.
 */
const EXPORT_COLUMNS: ExportColumn<FixedAsset>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Kode Aset', value: (row) => row.asset_number ?? row.number ?? `FA-${row.id}` },
  { header: 'Nama', value: (row) => row.name },
  { header: 'Kategori', value: (row) => row.category?.name },
  { header: 'Tgl Perolehan', value: (row) => toExcelDate(row.acquisition_date), format: 'date' },
  { header: 'Nilai Perolehan', value: (row) => toExcelNumber(row.acquisition_cost), format: 'currency' },
  { header: 'Akum Dep', value: (row) => toExcelNumber(row.accumulated_depreciation), format: 'currency' },
  { header: 'Nilai Buku', value: (row) => toExcelNumber(row.net_book_value), format: 'currency' },
  { header: 'Status', value: (row) => STATUS_LABEL[row.status] ?? row.status },
]

export default function FixedAssetListPage() {
  const { openRecordTab } = useRecordTab()
  const openTab = useOpenPrimaryTab()

  /**
   * Shell ini state-only: cukup daftarkan/aktifkan tab primernya, AppShell yang
   * mengarahkan router ke path tab itu. Profil yang dimaksud dititipkan lewat
   * store karena query string akan tertimpa (lihat useImportPresetStore).
   */
  const openOpeningImport = () => {
    useImportPresetStore.getState().requestProfile('fixed_asset_opening')
    openTab({
      id: 'master-data-import',
      menuKey: 'import',
      label: 'Impor Data',
      module: 'master-data',
      path: '/master-data/import',
    })
  }
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 })
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [status, setStatus] = useState<FixedAssetStatus | ''>('')
  const [assetClass, setAssetClass] = useState<FixedAssetClass | ''>('')

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = useMemo(() => ({
    search,
    category_id: categoryId,
    status,
    asset_class: assetClass,
  }), [assetClass, categoryId, search, status])

  const params = useMemo(() => ({
    page: pagination.pageIndex + 1,
    per_page: pagination.pageSize,
    ...listParams,
  }), [listParams, pagination.pageIndex, pagination.pageSize])

  const { data, isLoading, isFetching } = useFixedAssetList(params)
  const rows = data?.data ?? []

  const columns: ColumnDef<FixedAsset>[] = [
    {
      id: 'asset_number',
      header: 'Kode Aset',
      size: 150,
      meta: { sticky: true, stickyLeft: 0 },
      cell: ({ original }) => {
        const label = original.asset_number ?? original.number ?? `FA-${original.id}`
        return (
          <button
            type="button"
            className="font-semibold text-[#326273] hover:text-[#e39774]"
            onClick={() => openRecordTab({ label, path: `/fixed-assets/${original.id}` })}
          >
            {label}
          </button>
        )
      },
    },
    {
      id: 'name',
      header: 'Nama',
      size: 220,
      cell: ({ original }) => <span className="font-medium text-[#24323a]">{original.name}</span>,
    },
    {
      id: 'category',
      header: 'Kategori',
      size: 170,
      cell: ({ original }) => original.category?.name ?? '-',
    },
    {
      id: 'acquisition_date',
      header: 'Tgl Perolehan',
      size: 130,
      meta: { className: 'tabular-nums' },
      cell: ({ original }) => formatDate(original.acquisition_date),
    },
    {
      id: 'acquisition_cost',
      header: 'Nilai Perolehan',
      size: 150,
      meta: { className: 'text-right tabular-nums' },
      cell: ({ original }) => formatCurrency(original.acquisition_cost),
    },
    {
      id: 'accumulated_depreciation',
      header: 'Akum Dep',
      size: 140,
      meta: { className: 'text-right tabular-nums' },
      cell: ({ original }) => formatCurrency(original.accumulated_depreciation),
    },
    {
      id: 'net_book_value',
      header: 'Nilai Buku',
      size: 140,
      meta: { className: 'text-right tabular-nums' },
      cell: ({ original }) => formatCurrency(original.net_book_value),
    },
    {
      id: 'status',
      header: 'Status',
      size: 130,
      cell: ({ original }) => <StatusBadge status={original.status} />,
    },
  ]

  const sidebar = (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Cari</Label>
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama / kode..." className="h-8 text-[13px]" />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Kategori</Label>
        <SearchableSelect cacheKey="fa-category" value={categoryId} onChange={setCategoryId} onSearch={fixedAssetCategoryApi.search} placeholder="Semua kategori" size="sm" />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Status</Label>
        <select value={status} onChange={(event) => setStatus(event.target.value as FixedAssetStatus | '')} className="h-8 w-full rounded-md border border-[#d9e2e5] bg-white px-2 text-[13px] text-[#24323a]">
          <option value="">Semua status</option>
          {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">Kelas</Label>
        <select value={assetClass} onChange={(event) => setAssetClass(event.target.value as FixedAssetClass | '')} className="h-8 w-full rounded-md border border-[#d9e2e5] bg-white px-2 text-[13px] text-[#24323a]">
          <option value="">Semua kelas</option>
          <option value="tangible">Tangible</option>
          <option value="intangible">Intangible</option>
        </select>
      </div>
    </div>
  )

  return (
    <WorkspaceLayout
      title="Aset Tetap"
      breadcrumb={[{ label: 'Aset Tetap' }, { label: 'Daftar Aset' }]}
      sidebar={sidebar}
      action={
        <div className="flex items-center gap-2">
          <ListExportButton permission="fixed_assets.assets.export"
            filename="aktiva-tetap"
            sheetName="Aset Tetap"
            columns={EXPORT_COLUMNS}
            totalRows={data?.meta && typeof data.meta.total === 'number' ? data.meta.total : undefined}
            fetchPage={async (exportPage, exportPerPage) => {
              const response = await fixedAssetApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })
              // `fixedAssetApi.list()` mengembalikan `ApiResponse`, bukan
              // `PaginatedResponse` -- `meta`-nya bertipe lepas, jadi field
              // paginasi yang dibutuhkan tombol ekspor dibaca dan dikonversi
              // di sini, bukan dianggap sudah bertipe benar.
              const meta = response.meta ?? {}
              return {
                data: response.data ?? [],
                meta: {
                  last_page: typeof meta.last_page === 'number' ? meta.last_page : 1,
                  total: typeof meta.total === 'number' ? meta.total : undefined,
                },
              }
            }}
          />
          <PermissionGuard permission="fixed_assets.opening.import">
            <Button
              variant="outline"
              className="h-8 px-3 text-[13px]"
              onClick={openOpeningImport}
            >
              <Upload className="mr-1 h-3.5 w-3.5" />
              Impor Aset Awal
            </Button>
          </PermissionGuard>
          <PermissionGuard permission="fixed_assets.assets.create">
            <Button
              className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]"
              onClick={() => openRecordTab({ label: 'Aset Baru', path: '/fixed-assets/create' })}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Tambah Aset
            </Button>
          </PermissionGuard>
        </div>
      }
    >
      <div className="mb-3 empty:hidden"><PendingAssetPurchases /></div>
      <DataTable
        data={rows}
        columns={columns}
        totalRows={data?.meta && typeof data.meta.total === 'number' ? data.meta.total : rows.length}
        isLoading={isLoading}
        isFetching={isFetching}
        pagination={pagination}
        onPaginationChange={setPagination}
        emptyTitle="Belum ada aset tetap"
        emptyDescription="Tambah aset tetap atau kapitalisasi dari pembelian."
      />
    </WorkspaceLayout>
  )
}
