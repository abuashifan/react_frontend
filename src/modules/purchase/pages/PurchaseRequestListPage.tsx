import { useState } from 'react'
import { Plus } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { FilterSidebar, FilterSection } from '@/components/shared/layout/FilterSidebar'
import { DateRangeFilterSection } from '@/components/shared/filter/DateRangeFilterSection'
import { ListSearchBar } from '@/components/shared/filter/ListSearchBar'
import { DataTable } from '@/components/shared/table/DataTable'
import { ListExportButton, type ExportColumn } from '@/components/shared/table/ListExportButton'
import { DocumentStatusBadge } from '@/components/shared/document/DocumentStatusBadge'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatCurrency, formatDate } from '@/lib/utils'
import { usePurchaseRequestList, usePurchaseRequestMutations } from '../hooks/usePurchaseRequestList'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { purchaseRequestApi } from '../services/purchaseRequestApi'
import { fromPurchaseRequestResponse } from '../services/purchaseRequestAdapter'
import { toExcelDate } from '@/lib/exportXlsx'
import type { ColumnDef } from '@/components/shared/table/DataTable'
import type { PurchaseRequest, PurchaseRequestStatus } from '../types/purchaseRequest.types'
import { useRecordTab } from '@/hooks/useRecordTab'

const STATUSES: PurchaseRequestStatus[] = ['draft', 'submitted', 'approved', 'rejected', 'cancelled', 'converted']

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<PurchaseRequest>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor', value: (row) => row.number },
  { header: 'Tanggal', value: (row) => toExcelDate(row.date), format: 'date' },
  { header: 'Departemen', value: (row) => row.department?.name },
  { header: 'Total Estimasi', value: (row) => row.total_estimated, format: 'currency' },
  { header: 'Status', value: (row) => row.status },
]

export default function PurchaseRequestListPage() {
  const { openRecordTab } = useRecordTab()
  const [page, setPage] = useState(0)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [search, setSearch] = useState('')
  const [prevFilters, setPrevFilters] = useState('')
  const [filterStatus, setFilterStatus] = useState<PurchaseRequestStatus | undefined>()

  // Seluruh filter dikirim ke server, jadi perubahannya harus mengembalikan
  // halaman ke 1 -- memfilter dari halaman jauh akan mendarat di daftar kosong.
  const filterKey = `${search}|${String(filterStatus)}|${dateRange.from}|${dateRange.to}`
  if (filterKey !== prevFilters) {
    setPrevFilters(filterKey)
    setPage(0)
  }

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = {
    search: search || undefined,
    status: filterStatus,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
  }

  const { data, isLoading, isFetching } = usePurchaseRequestList({
    page: page + 1,
    per_page: 25,
    ...listParams,
  })

  const rows = data?.data ?? []
  const { remove: removeDocument } = usePurchaseRequestMutations()
  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'purchase.requests.delete',
    noun: 'permintaan pembelian',
    lockChangeable: ['draft', 'submitted', 'approved', 'rejected', 'cancelled'],
    onDone: () => setSelectedRows([]),
  })

  const columns: ColumnDef<PurchaseRequest>[] = [
    {
      id: 'number',
      header: 'Nomor',
      size: 140,
      meta: { sticky: true, stickyLeft: 0 },
      cell: ({ original }) => (
        <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/purchase/requests/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
          {original.number}
        </button>
      ),
    },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    { id: 'department', header: 'Departemen', size: 160, cell: ({ original }) => original.department?.name ?? '-' },
    {
      id: 'total_estimated',
      header: 'Total Estimasi',
      size: 140,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.total_estimated),
    },
    { id: 'status', header: 'Status', size: 120, cell: ({ original }) => <DocumentStatusBadge status={original.status} /> },
  ]

  const sidebar = (
    <FilterSidebar activeCount={[filterStatus, dateRange.from, dateRange.to].filter(Boolean).length} onReset={() => { setFilterStatus(undefined); setDateRange({ from: '', to: '' }) }}>
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor PR..."
          className="w-full max-w-none"
        />
      </div>
      <FilterSection title="Status">
        {STATUSES.map((s) => (
          <label key={s} className="flex cursor-pointer items-center gap-2">
            <Checkbox checked={filterStatus === s} onCheckedChange={(c) => setFilterStatus(c ? s : undefined)} />
            <span className="text-[12px] capitalize text-[#334155]">{s}</span>
          </label>
        ))}
      </FilterSection>
      <DateRangeFilterSection
        title="Tanggal"
        from={dateRange.from}
        to={dateRange.to}
        onChange={setDateRange}
      />
    </FilterSidebar>
  )

  return (
    <>
    <WorkspaceLayout
      title="Permintaan Pembelian"
      breadcrumb={[{ label: 'Pembelian' }, { label: 'Permintaan Pembelian' }]}
      sidebar={sidebar}
      action={
        <>
          <ListExportButton permission="purchase.requests.export"
            filename="permintaan-pembelian"
            sheetName="Permintaan Pembelian"
            columns={EXPORT_COLUMNS}
            totalRows={data?.meta.total}
            fetchPage={async (exportPage, exportPerPage) => {
              const response = await purchaseRequestApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })
              // Adapter yang sama dipakai hook daftarnya: endpoint mengirim bentuk MENTAH
              // (nomor & nominal bernama lain, angka sebagai string), bukan bentuk UI.
              return { ...response, data: response.data.map(fromPurchaseRequestResponse) }
            }}
          />
          <PermissionGuard permission="purchase.requests.create">
            <Button className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]" onClick={() => openRecordTab({ label: 'Permintaan Baru', path: '/purchase/requests/create' })}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Buat Permintaan Pembelian
            </Button>
          </PermissionGuard>
        </>
      }
    >
      <DataTable
        data={rows}
        columns={columns}
        totalRows={data?.meta.total ?? 0}
        isLoading={isLoading}
        isFetching={isFetching}
        pagination={{ pageIndex: page, pageSize: 25 }}
        onPaginationChange={(p) => {
          setPage(p.pageIndex)
          setSelectedRows([])
        }}
        selectedRows={selectedRows}
        onRowSelect={setSelectedRows}
        bulkActions={[bulkDelete.action]}
        emptyTitle="Belum ada permintaan pembelian"
        emptyDescription="Buat Permintaan Pembelian pertama untuk memulai proses pembelian."
      />
    </WorkspaceLayout>
      {bulkDelete.dialog}
    </>
  )
}
