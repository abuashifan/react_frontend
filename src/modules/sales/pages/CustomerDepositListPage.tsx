import { useState } from 'react'
import { Plus } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { FilterSidebar, FilterSection } from '@/components/shared/layout/FilterSidebar'
import { DateRangeFilterSection } from '@/components/shared/filter/DateRangeFilterSection'
import { ListSearchBar } from '@/components/shared/filter/ListSearchBar'
import { DataTable } from '@/components/shared/table/DataTable'
import { DocumentStatusBadge } from '@/components/shared/document/DocumentStatusBadge'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useCustomerDepositList, useCustomerDepositMutations } from '../hooks/useCustomerDepositList'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { ColumnDef } from '@/components/shared/table/DataTable'
import type { CustomerDeposit, CustomerDepositStatus } from '../types/customerDeposit.types'

const STATUSES: CustomerDepositStatus[] = ['draft', 'posted', 'partially_allocated', 'fully_allocated', 'refunded', 'void']

export default function CustomerDepositListPage() {
  const { openRecordTab } = useRecordTab()
  const [page, setPage] = useState(0)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [filterStatus, setFilterStatus] = useState<CustomerDepositStatus | undefined>()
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

  const { data, isLoading, isFetching } = useCustomerDepositList({
    page: page + 1,
    per_page: 25,
    search: search || undefined,
    status: filterStatus,
    customer_id: filterCustomer ?? undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
  })

  const rows = data?.data ?? []
  const { remove: removeDocument } = useCustomerDepositMutations()
  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'sales.deposits.delete',
    noun: 'uang muka pelanggan',
    hasEffects: (status) => status !== 'draft',
    onDone: () => setSelectedRows([]),
  })

  const activeFilters = [filterStatus, filterCustomer, dateRange.from, dateRange.to].filter(Boolean).length

  const columns: ColumnDef<CustomerDeposit>[] = [
    {
      id: 'number',
      header: 'Nomor',
      size: 140,
      meta: { sticky: true, stickyLeft: 0 },
      cell: ({ original }) => (
        <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/sales/customer-deposits/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
          {original.number}
        </button>
      ),
    },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    { id: 'customer', header: 'Pelanggan', size: 180, cell: ({ original }) => original.customer?.name ?? '-' },
    {
      id: 'amount',
      header: 'Jumlah',
      size: 130,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.amount),
    },
    {
      id: 'remaining_amount',
      header: 'Sisa',
      size: 120,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.remaining_amount),
    },
    {
      id: 'status',
      header: 'Status',
      size: 130,
      cell: ({ original }) => <DocumentStatusBadge status={original.status} />,
    },
  ]

  const sidebar = (
    <FilterSidebar activeCount={activeFilters} onReset={() => { setFilterStatus(undefined); setFilterCustomer(null); setDateRange({ from: '', to: '' }) }}>
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor uang muka, pelanggan..."
          className="w-full max-w-none"
        />
      </div>
      <FilterSection title="Status">
        {STATUSES.map((s) => (
          <label key={s} className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={filterStatus === s} onCheckedChange={(c) => setFilterStatus(c ? s : undefined)} />
            <span className="text-[12px] text-[#334155] capitalize">{s.replace(/_/g, ' ')}</span>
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
      title="Uang Muka Pelanggan"
      breadcrumb={[{ label: 'Penjualan' }, { label: 'Uang Muka Pelanggan' }]}
      sidebar={sidebar}
      action={
        <PermissionGuard permission="sales.deposits.create">
          <Button className="bg-[#e39774] hover:bg-[#d4845e] h-8 px-3 text-[13px]" onClick={() => openRecordTab({ label: 'Uang Muka Baru', path: '/sales/customer-deposits/create' })}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Buat Uang Muka
          </Button>
        </PermissionGuard>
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
        emptyTitle="Belum ada uang muka pelanggan"
        emptyDescription="Catat uang muka dari pelanggan."
      />
    </WorkspaceLayout>
      {bulkDelete.dialog}
    </>
  )
}
