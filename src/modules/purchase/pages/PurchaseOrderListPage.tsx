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
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { formatCurrency, formatDate } from '@/lib/utils'
import { usePurchaseOrderList, usePurchaseOrderMutations } from '../hooks/usePurchaseOrderList'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { purchaseOrderApi } from '../services/purchaseOrderApi'
import { fromPurchaseOrderResponse } from '../services/purchaseOrderAdapter'
import { toExcelDate } from '@/lib/exportXlsx'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { ColumnDef } from '@/components/shared/table/DataTable'
import type { PurchaseOrder, PurchaseOrderStatus } from '../types/purchaseOrder.types'
import { useRecordTab } from '@/hooks/useRecordTab'

const STATUSES: PurchaseOrderStatus[] = ['draft', 'approved', 'confirmed', 'cancelled', 'closed']

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<PurchaseOrder>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor Pesanan', value: (row) => row.number },
  { header: 'Nomor PR', value: (row) => row.purchase_request_number },
  { header: 'Tanggal', value: (row) => toExcelDate(row.date), format: 'date' },
  { header: 'Pemasok', value: (row) => row.vendor?.name },
  { header: 'Total', value: (row) => row.grand_total, format: 'currency' },
  { header: 'Status', value: (row) => row.status },
]

export default function PurchaseOrderListPage() {
  const { openRecordTab } = useRecordTab()
  const [page, setPage] = useState(0)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [search, setSearch] = useState('')
  const [prevFilters, setPrevFilters] = useState('')
  const [filterStatus, setFilterStatus] = useState<PurchaseOrderStatus | undefined>()
  const [filterVendor, setFilterVendor] = useState<number | null>(null)

  // Seluruh filter dikirim ke server, jadi perubahannya harus mengembalikan
  // halaman ke 1 -- memfilter dari halaman jauh akan mendarat di daftar kosong.
  const filterKey = `${search}|${String(filterStatus)}|${dateRange.from}|${dateRange.to}|${String(filterVendor)}`
  if (filterKey !== prevFilters) {
    setPrevFilters(filterKey)
    setPage(0)
  }

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = {
    search: search || undefined,
    status: filterStatus,
    vendor_id: filterVendor ?? undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
  }

  const { data, isLoading, isFetching } = usePurchaseOrderList({
    page: page + 1,
    per_page: 25,
    ...listParams,
  })

  const rows = data?.data ?? []
  const { remove: removeDocument } = usePurchaseOrderMutations()
  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'purchase.orders.delete',
    noun: 'pesanan pembelian',
    lockChangeable: ['draft', 'approved', 'cancelled'],
    onDone: () => setSelectedRows([]),
  })

  const activeFilters = [filterStatus, filterVendor, dateRange.from, dateRange.to].filter(Boolean).length
  const columns: ColumnDef<PurchaseOrder>[] = [
    {
      id: 'number',
      header: 'Nomor Pesanan',
      size: 140,
      meta: { sticky: true, stickyLeft: 0 },
      cell: ({ original }) => (
        <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/purchase/orders/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
          {original.number}
        </button>
      ),
    },
    { id: 'pr', header: 'Nomor PR', size: 130, cell: ({ original }) => original.purchase_request_number ?? '-' },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    { id: 'vendor', header: 'Pemasok', size: 200, cell: ({ original }) => original.vendor?.name ?? '-' },
    {
      id: 'grand_total',
      header: 'Total',
      size: 140,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.grand_total),
    },
    { id: 'status', header: 'Status', size: 120, cell: ({ original }) => <DocumentStatusBadge status={original.status} /> },
  ]

  const sidebar = (
    <FilterSidebar activeCount={activeFilters} onReset={() => { setFilterStatus(undefined); setFilterVendor(null); setDateRange({ from: '', to: '' }) }}>
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor pesanan, pemasok..."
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
      <FilterSection title="Pemasok">
        <SearchableSelect cacheKey="contact"
          value={filterVendor}
          onChange={(v) => setFilterVendor(v)}
          onSearch={(q) => kontakApi.search(q, 'supplier')}
          placeholder="Semua pemasok"
        />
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
      title="Pesanan Pembelian"
      breadcrumb={[{ label: 'Pembelian' }, { label: 'Pesanan Pembelian' }]}
      sidebar={sidebar}
      action={
        <>
          <ListExportButton permission="purchase.orders.export"
            filename="purchase-order"
            sheetName="Pesanan Pembelian"
            columns={EXPORT_COLUMNS}
            totalRows={data?.meta.total}
            fetchPage={async (exportPage, exportPerPage) => {
              const response = await purchaseOrderApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })
              // Adapter yang sama dipakai hook daftarnya: endpoint mengirim bentuk MENTAH
              // (nomor & nominal bernama lain, angka sebagai string), bukan bentuk UI.
              return { ...response, data: response.data.map(fromPurchaseOrderResponse) }
            }}
          />
          <PermissionGuard permission="purchase.orders.create">
            <Button className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]" onClick={() => openRecordTab({ label: 'Pesanan Pembelian Baru', path: '/purchase/orders/create' })}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Buat Pesanan Pembelian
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
        emptyTitle="Belum ada pesanan pembelian"
        emptyDescription="Buat Pesanan Pembelian baru atau konversi dari Permintaan Pembelian."
      />
    </WorkspaceLayout>
      {bulkDelete.dialog}
    </>
  )
}
