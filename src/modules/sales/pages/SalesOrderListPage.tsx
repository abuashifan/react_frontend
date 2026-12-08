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
import { useRecordTab } from '@/hooks/useRecordTab'
import { useSalesOrderList, useSalesOrderMutations } from '../hooks/useSalesOrderList'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { salesOrderApi } from '../services/salesOrderApi'
import { toExcelDate } from '@/lib/exportXlsx'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { ColumnDef } from '@/components/shared/table/DataTable'
import type { SalesOrder, SalesOrderStatus } from '../types/salesOrder.types'

const STATUSES: SalesOrderStatus[] = ['draft', 'approved', 'confirmed', 'cancelled', 'closed']

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<SalesOrder>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor Pesanan', value: (row) => row.number },
  { header: 'Tanggal', value: (row) => toExcelDate(row.date), format: 'date' },
  { header: 'Pelanggan', value: (row) => row.customer?.name },
  { header: 'Penawaran Penjualan', value: (row) => row.quotation_number },
  { header: 'Total', value: (row) => row.grand_total, format: 'currency' },
  { header: 'Status', value: (row) => row.status },
]

export default function SalesOrderListPage() {
  const { openRecordTab } = useRecordTab()
  const [page, setPage] = useState(0)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [filterStatus, setFilterStatus] = useState<SalesOrderStatus | undefined>()
  const [filterCustomer, setFilterCustomer] = useState<number | null>(null)
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [search, setSearch] = useState('')
  const [prevFilters, setPrevFilters] = useState('')
  // Seluruh filter dikirim ke server, jadi perubahannya harus mengembalikan
  // halaman ke 1 -- memfilter dari halaman jauh akan mendarat di daftar kosong.
  const filterKey = `${search}|${String(filterStatus)}|${dateRange.from}|${dateRange.to}|${String(filterCustomer)}`
  if (filterKey !== prevFilters) {
    setPrevFilters(filterKey)
    setPage(0)
  }

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = {
    search: search || undefined,
    status: filterStatus,
    customer_id: filterCustomer ?? undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
  }

  const { data, isLoading, isFetching } = useSalesOrderList({
    page: page + 1,
    per_page: 25,
    ...listParams,
  })

  const rows = data?.data ?? []
  const { remove: removeDocument } = useSalesOrderMutations()
  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'sales.orders.delete',
    noun: 'pesanan penjualan',
    lockChangeable: ['draft', 'approved', 'cancelled'],
    onDone: () => setSelectedRows([]),
  })

  const activeFilters = [filterStatus, filterCustomer, dateRange.from, dateRange.to].filter(Boolean).length

  const columns: ColumnDef<SalesOrder>[] = [
    {
      id: 'number',
      header: 'Nomor Pesanan',
      size: 140,
      meta: { sticky: true, stickyLeft: 0 },
      cell: ({ original }) => (
        <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/sales/orders/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
          {original.number}
        </button>
      ),
    },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    { id: 'customer', header: 'Pelanggan', size: 200, cell: ({ original }) => original.customer?.name ?? '-' },
    { id: 'quotation', header: 'Penawaran Penjualan', size: 130, cell: ({ original }) => original.quotation_number ?? '-' },
    {
      id: 'grand_total',
      header: 'Total',
      size: 130,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.grand_total),
    },
    {
      id: 'status',
      header: 'Status',
      size: 120,
      cell: ({ original }) => <DocumentStatusBadge status={original.status} />,
    },
  ]

  const sidebar = (
    <FilterSidebar activeCount={activeFilters} onReset={() => { setFilterStatus(undefined); setFilterCustomer(null); setDateRange({ from: '', to: '' }) }}>
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor pesanan, pelanggan..."
          className="w-full max-w-none"
        />
      </div>
      <FilterSection title="Status">
        {STATUSES.map((s) => (
          <label key={s} className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={filterStatus === s} onCheckedChange={(c) => setFilterStatus(c ? s : undefined)} />
            <span className="text-[12px] text-[#334155] capitalize">{s}</span>
          </label>
        ))}
      </FilterSection>
      <FilterSection title="Pelanggan">
        <SearchableSelect cacheKey="contact"
          value={filterCustomer}
          onChange={(v) => setFilterCustomer(v)}
          onSearch={(q) => kontakApi.search(q, 'customer')}
          placeholder="Semua pelanggan"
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
      title="Pesanan Penjualan"
      breadcrumb={[{ label: 'Penjualan' }, { label: 'Pesanan Penjualan' }]}
      sidebar={sidebar}
      action={
        <>
          <ListExportButton permission="sales.orders.export"
            filename="sales-order"
            sheetName="Pesanan Penjualan"
            columns={EXPORT_COLUMNS}
            totalRows={data?.meta.total}
            fetchPage={(exportPage, exportPerPage) => salesOrderApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })}
          />
          <PermissionGuard permission="sales.orders.create">
            <Button className="bg-[#e39774] hover:bg-[#d4845e] h-8 px-3 text-[13px]" onClick={() => openRecordTab({ label: 'Pesanan Penjualan Baru', path: '/sales/orders/create' })}>
              <Plus className="w-3.5 h-3.5 mr-1" /> Buat Pesanan Penjualan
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
        emptyTitle="Belum ada pesanan penjualan"
        emptyDescription="Buat pesanan penjualan dari penawaran atau langsung."
      />
    </WorkspaceLayout>
      {bulkDelete.dialog}
    </>
  )
}
