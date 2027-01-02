import { useState } from 'react'
import { Plus, Trash2, AlertTriangle } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FilterSidebar, FilterSection } from '@/components/shared/layout/FilterSidebar'
import { ListSearchBar } from '@/components/shared/filter/ListSearchBar'
import { DataTable } from '@/components/shared/table/DataTable'
import { ListExportButton, type ExportColumn } from '@/components/shared/table/ListExportButton'
import { DocumentStatusBadge } from '@/components/shared/document/DocumentStatusBadge'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { Button } from '@/components/ui/button'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { UNPOSTED_STATUSES } from '@/modules/settings/hooks/useTransactionEditMode'
import { MultiCheckboxFilter } from '@/components/shared/filter/MultiCheckboxFilter'
import { DateRangeFilterSection } from '@/components/shared/filter/DateRangeFilterSection'
import { AmountRangeFilterSection } from '@/components/shared/filter/AmountRangeFilterSection'
import { amountRangeParams, EMPTY_AMOUNT_RANGE } from '@/components/shared/filter/amountRangeUtils'
import { formatCurrency, formatDate, todayInputValue } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage, getBulkFailureDetail } from '@/lib/apiError'
import { useVendorBillList, useVendorBillMutations } from '../hooks/useVendorBillList'
import { vendorBillApi } from '../services/vendorBillApi'
import { fromVendorBillResponse } from '../services/vendorBillAdapter'
import { toExcelDate } from '@/lib/exportXlsx'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { BulkAction, ColumnDef } from '@/components/shared/table/DataTable'
import type { VendorBill, VendorBillStatus } from '../types/vendorBill.types'
import { useRecordTab } from '@/hooks/useRecordTab'

const STATUSES: VendorBillStatus[] = ['draft', 'approved', 'posted', 'partially_paid', 'paid', 'returned', 'void']

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<VendorBill>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor Faktur', value: (row) => row.number },
  { header: 'Tanggal', value: (row) => toExcelDate(row.date), format: 'date' },
  { header: 'Jatuh Tempo', value: (row) => toExcelDate(row.due_date), format: 'date' },
  { header: 'Pemasok', value: (row) => row.vendor?.name },
  { header: 'Nomor Pesanan', value: (row) => row.purchase_order_number },
  { header: 'Total', value: (row) => row.grand_total, format: 'currency' },
  { header: 'Dibayar', value: (row) => row.paid_amount, format: 'currency' },
  { header: 'Sisa', value: (row) => row.balance_due, format: 'currency' },
  { header: 'Status', value: (row) => row.status },
]

export default function VendorBillListPage() {
  const { openRecordTab } = useRecordTab()
  const { toast } = useToast()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(25)
  const [search, setSearch] = useState('')
  const [prevSearch, setPrevSearch] = useState('')
  const [filterStatuses, setFilterStatuses] = useState<VendorBillStatus[]>([])
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [amountRange, setAmountRange] = useState(EMPTY_AMOUNT_RANGE)
  const [filterVendor, setFilterVendor] = useState<number | null>(null)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [bulkVoidIds, setBulkVoidIds] = useState<string[]>([])
  const [isBulkVoidOpen, setBulkVoidOpen] = useState(false)
  const { void: voidBill, remove: removeDocument } = useVendorBillMutations()

  if (search !== prevSearch) {
    setPrevSearch(search)
    setPage(0)
  }

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = {
    search: search || undefined,
    status: filterStatuses.length > 0 ? filterStatuses.join(',') : undefined,
    vendor_id: filterVendor ?? undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
    ...amountRangeParams(amountRange),
  }

  const { data, isLoading, isFetching, isError, refetch } = useVendorBillList({
    page: page + 1,
    per_page: pageSize,
    ...listParams,
  })

  const rows = data?.data ?? []

  const activeFilters = [search, filterStatuses.length > 0, dateRange.from, dateRange.to, amountRange.min, amountRange.max, filterVendor].filter(Boolean).length

  const resetSelection = () => {
    setPage(0)
    setSelectedRows([])
  }

  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'purchase.bills.delete',
    noun: 'faktur pembelian',
    lockChangeable: UNPOSTED_STATUSES,
    hasEffects: (status) => !['draft', 'approved'].includes(status),
    onDone: () => setSelectedRows([]),
  })

  const voidActions: BulkAction[] = [
    {
      id: 'bulk-void',
      label: 'Void Terpilih',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      variant: 'destructive',
      permission: 'purchase.bills.delete',
      onClick: (ids) => {
        const eligible = rows.filter((bill) => ids.includes(String(bill.id)) && bill.status !== 'void')
        if (eligible.length === 0) {
          toast.warning('Dokumen yang dipilih tidak bisa di-void.')
          return
        }
        setBulkVoidIds(eligible.map((bill) => String(bill.id)))
        setBulkVoidOpen(true)
      },
    },
  ]
  const bulkActions: BulkAction[] = [...voidActions, bulkDelete.action]

  const handleBulkVoid = async (reason: string) => {
    const selectedBills = rows.filter((bill) => bulkVoidIds.includes(String(bill.id)))
    if (selectedBills.length === 0) {
      toast.warning('Tidak ada faktur pembelian valid untuk di-void.')
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      return
    }

    try {
      const results = await Promise.allSettled(selectedBills.map((bill) => voidBill.mutateAsync({ id: Number(bill.id), reason })))
      const successCount = results.filter((result) => result.status === 'fulfilled').length
      const failureCount = results.length - successCount
      const failureDetail = getBulkFailureDetail(results)

      if (failureCount === 0) {
        toast.success(`${successCount} faktur pembelian berhasil di-void.`)
      } else if (successCount === 0) {
        toast.error(`Gagal void ${failureCount} faktur pembelian.${failureDetail ? ` ${failureDetail}` : ''}`)
      } else {
        toast.warning(`${successCount} faktur pembelian berhasil di-void, ${failureCount} gagal.${failureDetail ? ` ${failureDetail}` : ''}`)
      }
    } catch (bulkError) {
      toast.error(getApiErrorMessage(bulkError, 'Gagal memproses bulk void.'))
    } finally {
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      setSelectedRows([])
    }
  }

  const columns: ColumnDef<VendorBill>[] = [
    {
      id: 'number',
      header: 'Nomor Faktur',
      size: 140,
      meta: { sticky: true, stickyLeft: 32 },
      cell: ({ original }) => (
        <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/purchase/bills/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
          {original.number}
        </button>
      ),
    },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    {
      id: 'due_date',
      header: 'Jatuh Tempo',
      size: 120,
      cell: ({ original }) => {
        if (!original.due_date) return '-'
        const overdue = original.due_date < todayInputValue() && !['paid', 'void'].includes(original.status)
        return <span className={overdue ? 'font-semibold text-red-600' : ''}>{formatDate(original.due_date)}</span>
      },
    },
    { id: 'vendor', header: 'Pemasok', size: 190, cell: ({ original }) => original.vendor?.name ?? '-' },
    {
      id: 'grand_total',
      header: 'Total',
      size: 130,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.grand_total),
    },
    {
      id: 'balance_due',
      header: 'Sisa',
      size: 130,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.balance_due),
    },
    { id: 'status', header: 'Status', size: 130, cell: ({ original }) => <DocumentStatusBadge status={original.status} /> },
  ]

  const sidebar = (
    <FilterSidebar
      activeCount={activeFilters}
      onReset={() => {
        setSearch('')
        setFilterStatuses([])
        setDateRange({ from: '', to: '' })
        setAmountRange(EMPTY_AMOUNT_RANGE)
        setFilterVendor(null)
        resetSelection()
      }}
    >
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor faktur, pemasok..."
          className="w-full max-w-none"
        />
      </div>
      <MultiCheckboxFilter
        title="Status"
        options={STATUSES.map((status) => ({ value: status, label: status.replace('_', ' ') }))}
        value={filterStatuses}
        onChange={(next) => {
          setFilterStatuses(next)
          resetSelection()
        }}
      />
      <DateRangeFilterSection
        from={dateRange.from}
        to={dateRange.to}
        onChange={(next) => {
          setDateRange(next)
          resetSelection()
        }}
      />
      <AmountRangeFilterSection
        value={amountRange}
        onChange={(next) => {
          setAmountRange(next)
          resetSelection()
        }}
      />
      <FilterSection title="Pemasok">
        <SearchableSelect cacheKey="contact"
          value={filterVendor}
          onChange={(v) => {
            setFilterVendor(v)
            resetSelection()
          }}
          onSearch={(q) => kontakApi.search(q, 'supplier')}
          placeholder="Semua pemasok"
        />
      </FilterSection>
    </FilterSidebar>
  )

  return (
    <>
      <WorkspaceLayout
        title="Faktur Pembelian"
        breadcrumb={[{ label: 'Pembelian' }, { label: 'Faktur Pembelian' }]}
        sidebar={sidebar}
        action={
          <>
            <ListExportButton permission="purchase.bills.export"
              filename="tagihan-vendor"
              sheetName="Faktur Pembelian"
              columns={EXPORT_COLUMNS}
              totalRows={data?.meta.total}
              fetchPage={async (exportPage, exportPerPage) => {
                const response = await vendorBillApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })
                // Adapter yang sama dipakai hook daftarnya: endpoint mengirim bentuk MENTAH
                // (nomor & nominal bernama lain, angka sebagai string), bukan bentuk UI.
                return { ...response, data: response.data.map(fromVendorBillResponse) }
              }}
            />
            <PermissionGuard permission="purchase.bills.create">
              <Button className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]" onClick={() => openRecordTab({ label: 'Faktur Pembelian Baru', path: '/purchase/bills/create' })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Buat Faktur Pembelian
              </Button>
            </PermissionGuard>
          </>
        }
      >
        {isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Gagal memuat faktur pembelian"
            description="Terjadi kesalahan saat mengambil data. Periksa koneksi lalu coba lagi."
            action={
              <Button variant="outline" className="h-8 px-3 text-[13px]" onClick={() => void refetch()}>
                Coba Lagi
              </Button>
            }
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            totalRows={data?.meta.total ?? 0}
            isLoading={isLoading}
            isFetching={isFetching}
            pagination={{ pageIndex: page, pageSize }}
            onPaginationChange={(p) => {
              setPage(p.pageIndex)
              setPageSize(p.pageSize)
              setSelectedRows([])
            }}
            selectedRows={selectedRows}
            onRowSelect={setSelectedRows}
            bulkActions={bulkActions}
            emptyTitle="Belum ada faktur pembelian"
            emptyDescription="Buat faktur pembelian dari Pesanan Pembelian atau Penerimaan Barang yang sudah diterima."
          />
        )}
      </WorkspaceLayout>

      <VoidConfirmDialog
        isOpen={isBulkVoidOpen}
        onClose={() => {
          setBulkVoidOpen(false)
          setBulkVoidIds([])
          setSelectedRows([])
        }}
        onConfirm={(reason) => void handleBulkVoid(reason)}
        documentNumber={
          bulkVoidIds.length === 1
            ? (rows.find((row) => String(row.id) === bulkVoidIds[0])?.number ?? '1 dokumen terpilih')
            : `${bulkVoidIds.length} dokumen terpilih`
        }
        isLoading={voidBill.isPending}
      />
      {bulkDelete.dialog}
    </>
  )
}
