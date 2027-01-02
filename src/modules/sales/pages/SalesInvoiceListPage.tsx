import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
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
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage, getBulkFailureDetail } from '@/lib/apiError'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useSalesInvoiceList, useSalesInvoiceMutations } from '../hooks/useSalesInvoiceList'
import { salesInvoiceApi } from '../services/salesInvoiceApi'
import { toExcelDate } from '@/lib/exportXlsx'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import type { BulkAction, ColumnDef } from '@/components/shared/table/DataTable'
import type { SalesInvoice, SalesInvoiceStatus } from '../types/salesInvoice.types'

const STATUSES: SalesInvoiceStatus[] = ['draft', 'approved', 'posted', 'partially_paid', 'paid', 'returned', 'void']
function isOverdue(invoice: SalesInvoice): boolean {
  if (!invoice.due_date) return false
  if (invoice.balance_due <= 0) return false
  return new Date(invoice.due_date) < new Date()
}

/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<SalesInvoice>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor', value: (row) => row.number },
  { header: 'Nomor Bukti', value: (row) => row.external_reference },
  { header: 'Tanggal', value: (row) => toExcelDate(row.date), format: 'date' },
  { header: 'Pelanggan', value: (row) => row.customer?.name },
  { header: 'Jatuh Tempo', value: (row) => toExcelDate(row.due_date), format: 'date' },
  { header: 'Total', value: (row) => row.grand_total, format: 'currency' },
  { header: 'Dibayar', value: (row) => row.paid_amount, format: 'currency' },
  { header: 'Sisa', value: (row) => row.balance_due, format: 'currency' },
  { header: 'Status', value: (row) => row.status },
  // Kolom tabel menandai jatuh tempo lewat warna teks; warna tidak ikut ke file,
  // jadi statusnya dijadikan kolom sendiri supaya tetap terbaca di Excel.
  { header: 'Terlambat', value: (row) => (isOverdue(row) ? 'Ya' : 'Tidak') },
]

export default function SalesInvoiceListPage() {
  const { openRecordTab } = useRecordTab()
  const { toast } = useToast()
  const [page, setPage] = useState(0)
  const [filterStatuses, setFilterStatuses] = useState<SalesInvoiceStatus[]>([])
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [amountRange, setAmountRange] = useState(EMPTY_AMOUNT_RANGE)
  const [filterCustomer, setFilterCustomer] = useState<number | null>(null)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [bulkVoidIds, setBulkVoidIds] = useState<string[]>([])
  const [isBulkVoidOpen, setBulkVoidOpen] = useState(false)
  const [search, setSearch] = useState('')
  // Semua filter dikirim ke server, jadi perubahannya harus mengembalikan
  // halaman ke 1 -- kalau tidak, pengguna di halaman 5 yang memfilter sampai
  // tersisa 2 halaman akan melihat daftar kosong dan mengira filternya rusak.
  const [prevFilters, setPrevFilters] = useState('')
  const filterKey = `${search}|${filterStatuses.join(',')}|${dateRange.from}|${dateRange.to}|${String(filterCustomer)}`
  if (filterKey !== prevFilters) {
    setPrevFilters(filterKey)
    setPage(0)
  }
  const { void: voidInvoice, remove: removeDocument } = useSalesInvoiceMutations()

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter yang PERSIS
  // sama dengan tabel.
  const listParams = {
    search: search || undefined,
    customer_id: filterCustomer ?? undefined,
    status: filterStatuses.length > 0 ? filterStatuses.join(',') : undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
    ...amountRangeParams(amountRange),
  }

  const { data, isLoading, isFetching } = useSalesInvoiceList({
    page: page + 1,
    per_page: 25,
    ...listParams,
  })

  const rows = useMemo(() => data?.data ?? [], [data])

  const activeFilters = [filterStatuses.length > 0, dateRange.from, dateRange.to, amountRange.min, amountRange.max, filterCustomer].filter(Boolean).length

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
    permission: 'sales.invoices.delete',
    noun: 'faktur penjualan',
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
      permission: 'sales.invoices.delete',
      onClick: (ids) => {
        const eligible = rows.filter((invoice) => ids.includes(String(invoice.id)) && invoice.status !== 'void')
        if (eligible.length === 0) {
          toast.warning('Dokumen yang dipilih tidak bisa di-void.')
          return
        }
        setBulkVoidIds(eligible.map((invoice) => String(invoice.id)))
        setBulkVoidOpen(true)
      },
    },
  ]
  const bulkActions: BulkAction[] = [...voidActions, bulkDelete.action]

  const handleBulkVoid = async (reason: string) => {
    const selectedInvoices = rows.filter((invoice) => bulkVoidIds.includes(String(invoice.id)))
    if (selectedInvoices.length === 0) {
      toast.warning('Tidak ada faktur penjualan valid untuk di-void.')
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      return
    }

    try {
      const results = await Promise.allSettled(
        selectedInvoices.map((invoice) => voidInvoice.mutateAsync({ id: Number(invoice.id), reason })),
      )
      const successCount = results.filter((result) => result.status === 'fulfilled').length
      const failureCount = results.length - successCount
      const failureDetail = getBulkFailureDetail(results)

      if (failureCount === 0) {
        toast.success(`${successCount} faktur penjualan berhasil di-void.`)
      } else if (successCount === 0) {
        toast.error(`Gagal void ${failureCount} faktur penjualan.${failureDetail ? ` ${failureDetail}` : ''}`)
      } else {
        toast.warning(`${successCount} faktur penjualan berhasil di-void, ${failureCount} gagal.${failureDetail ? ` ${failureDetail}` : ''}`)
      }
    } catch (bulkError) {
      toast.error(getApiErrorMessage(bulkError, 'Gagal memproses bulk void.'))
    } finally {
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      setSelectedRows([])
    }
  }

  const columns: ColumnDef<SalesInvoice>[] = [
    {
      id: 'number',
      header: 'Nomor',
      size: 140,
      meta: { sticky: true, stickyLeft: 32 },
      cell: ({ original }) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => openRecordTab({ label: original.number, path: `/sales/invoices/${original.id}` })}
            className="font-medium text-[#5c9ead] hover:underline"
          >
            {original.number}
          </button>
          {original.external_reference && (
            <span className="block truncate text-[11px] leading-4 text-[#64748b]" title={`Nomor bukti ${original.external_reference}`}>
              {original.external_reference}
            </span>
          )}
        </div>
      ),
    },
    { id: 'date', header: 'Tanggal', size: 110, cell: ({ original }) => formatDate(original.date) },
    { id: 'customer', header: 'Pelanggan', size: 180, cell: ({ original }) => original.customer?.name ?? '-' },
    {
      id: 'due_date',
      header: 'Jatuh Tempo',
      size: 120,
      cell: ({ original }) => (
        <span className={cn(isOverdue(original) && 'text-[#991B1B] font-medium')}>
          {original.due_date ? formatDate(original.due_date) : '-'}
        </span>
      ),
    },
    {
      id: 'grand_total',
      header: 'Total',
      size: 130,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => formatCurrency(original.grand_total),
    },
    {
      id: 'paid_amount',
      header: 'Dibayar',
      size: 120,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => <span className="text-[#065F46]">{formatCurrency(original.paid_amount)}</span>,
    },
    {
      id: 'balance_due',
      header: 'Sisa',
      size: 120,
      meta: { className: 'tabular-nums text-right' },
      cell: ({ original }) => (
        <span className={cn(original.balance_due > 0 && isOverdue(original) ? 'text-[#991B1B] font-medium' : original.balance_due > 0 ? 'text-[#24323a]' : 'text-[#065F46]')}>
          {formatCurrency(original.balance_due)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      size: 130,
      cell: ({ original }) => <DocumentStatusBadge status={original.status} />,
    },
  ]

  const sidebar = (
    <FilterSidebar
      activeCount={activeFilters}
      onReset={() => {
        setFilterStatuses([])
        setDateRange({ from: '', to: '' })
        setAmountRange(EMPTY_AMOUNT_RANGE)
        setFilterCustomer(null)
        resetSelection()
      }}
    >
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari nomor faktur, nomor bukti, pelanggan..."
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
      <FilterSection title="Pelanggan">
        <SearchableSelect cacheKey="contact"
          value={filterCustomer}
          onChange={(v) => {
            setFilterCustomer(v)
            resetSelection()
          }}
          onSearch={(q) => kontakApi.search(q, 'customer')}
          placeholder="Semua pelanggan"
        />
      </FilterSection>
    </FilterSidebar>
  )

  return (
    <>
      <WorkspaceLayout
        title="Faktur Penjualan"
        breadcrumb={[{ label: 'Penjualan' }, { label: 'Faktur Penjualan' }]}
        sidebar={sidebar}
        action={
          <>
            <ListExportButton permission="sales.invoices.export"
              filename="invoice-penjualan"
              sheetName="Faktur Penjualan"
              columns={EXPORT_COLUMNS}
              totalRows={data?.meta.total}
              fetchPage={(exportPage, exportPerPage) => salesInvoiceApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })}
            />
            <PermissionGuard permission="sales.invoices.create">
              <Button
                className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]"
                onClick={() => openRecordTab({ label: 'Faktur Penjualan Baru', path: '/sales/invoices/create' })}
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Buat Faktur Penjualan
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
          bulkActions={bulkActions}
          emptyTitle="Belum ada faktur penjualan"
          emptyDescription="Buat faktur penjualan dari pesanan penjualan, pengiriman barang, atau manual."
        />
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
        isLoading={voidInvoice.isPending}
      />
      {bulkDelete.dialog}
    </>
  )
}
