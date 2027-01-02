import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { FilterSidebar } from '@/components/shared/layout/FilterSidebar'
import { DataTable } from '@/components/shared/table/DataTable'
import { ListExportButton, type ExportColumn } from '@/components/shared/table/ListExportButton'
import { PermissionGuard } from '@/components/shared/PermissionGuard'
import { Button } from '@/components/ui/button'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { useBulkDelete } from '@/components/shared/document/useBulkDelete'
import { ListSearchBar } from '@/components/shared/filter/ListSearchBar'
import { MultiCheckboxFilter } from '@/components/shared/filter/MultiCheckboxFilter'
import { DateRangeFilterSection } from '@/components/shared/filter/DateRangeFilterSection'
import { AmountRangeFilterSection } from '@/components/shared/filter/AmountRangeFilterSection'
import { amountRangeParams, EMPTY_AMOUNT_RANGE } from '@/components/shared/filter/amountRangeUtils'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage, getBulkFailureDetail } from '@/lib/apiError'
import { useListSort } from '@/hooks/useListSort'
import { useCashReceiptList, useCashReceiptMutations } from '../hooks/useCashBankList'
import { cashReceiptApi } from '../services/cashBankApi'
import { toExcelDate } from '@/lib/exportXlsx'
import type { BulkAction, ColumnDef } from '@/components/shared/table/DataTable'
import type { CashReceipt, CashBankStatus } from '../types/cashBank.types'
import { useRecordTab } from '@/hooks/useRecordTab'

const STATUSES: CashBankStatus[] = ['draft', 'posted', 'void']
/**
 * Kolom file ekspor: sama dengan kolom tabel, ditambah `ID` di depan.
 * ID dibutuhkan supaya baris hasil ekspor bisa dicocokkan kembali dengan
 * record di sistem (impor balik, rekonsiliasi manual, tiket dukungan).
 */
const EXPORT_COLUMNS: ExportColumn<CashReceipt>[] = [
  { header: 'ID', value: (row) => row.id },
  { header: 'Nomor', value: (row) => row.number },
  { header: 'Nomor Bukti', value: (row) => row.external_reference },
  { header: 'Tanggal', value: (row) => toExcelDate(row.receipt_date), format: 'date' },
  { header: 'Akun Kas/Bank', value: (row) => row.cash_bank_account?.name },
  { header: 'Kontak', value: (row) => row.contact?.name },
  { header: 'Catatan', value: (row) => row.notes },
  { header: 'Jumlah', value: (row) => row.amount, format: 'currency' },
  // Status disaring lewat sidebar dan tidak jadi kolom tabel, tapi wajib ada di
  // file -- dokumen void tidak boleh terlihat sama dengan yang sudah diposting.
  { header: 'Status', value: (row) => row.status },
  { header: 'Dibuat Oleh', value: (row) => row.created_by_name },
]

export default function CashReceiptListPage() {
  const { openRecordTab } = useRecordTab()
  const { toast } = useToast()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [prevFilters, setPrevFilters] = useState('')
  const [filterStatuses, setFilterStatuses] = useState<CashBankStatus[]>([])
  const [dateRange, setDateRange] = useState({ from: '', to: '' })
  const [amountRange, setAmountRange] = useState(EMPTY_AMOUNT_RANGE)
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [bulkVoidIds, setBulkVoidIds] = useState<string[]>([])
  const [isBulkVoidOpen, setBulkVoidOpen] = useState(false)
  const { void: voidReceipt, remove: removeDocument } = useCashReceiptMutations()

  const resetSelection = () => {
    setPage(0)
    setSelectedRows([])
  }

  // Sorting dilakukan server-side; nilai `key` harus cocok dengan allowlist
  // `$listSortable` di CashReceiptService.
  const { sort, toggleSort, setSort, sortParams } = useListSort({ key: 'receipt_date', direction: 'desc' })

  // Semua filter kini dikirim ke server, jadi perubahannya harus
  // mengembalikan halaman ke 1 -- kalau tidak, memfilter dari halaman jauh
  // akan mendarat di daftar kosong.
  const filterKey = `${search}|${filterStatuses.join(',')}|${dateRange.from}|${dateRange.to}|${sort?.key ?? ''}|${sort?.direction ?? ''}`
  if (filterKey !== prevFilters) {
    setPrevFilters(filterKey)
    setPage(0)
    setSelectedRows([])
  }

  // Dipisah dari page/per_page supaya tombol ekspor memakai filter DAN urutan
  // yang persis sama dengan tabel.
  const listParams = {
    search: search || undefined,
    status: filterStatuses.length > 0 ? filterStatuses.join(',') : undefined,
    date_from: dateRange.from || undefined,
    date_to: dateRange.to || undefined,
    ...amountRangeParams(amountRange),
    ...sortParams,
  }

  const { data, isLoading, isFetching } = useCashReceiptList({
    page: page + 1,
    per_page: 25,
    ...listParams,
  })
  const rows = useMemo(() => data?.data ?? [], [data])

  const activeFilters = [filterStatuses.length > 0, dateRange.from, dateRange.to, amountRange.min, amountRange.max].filter(Boolean).length

  const bulkDelete = useBulkDelete({
    rows,
    getId: (row) => row.id,
    getNumber: (row) => row.number,
    getStatus: (row) => row.status,
    remove: removeDocument,
    permission: 'cash_bank.receipts.delete',
    noun: 'penerimaan kas',
    hasEffects: (status) => status === 'posted',
    onDone: () => setSelectedRows([]),
  })

  const voidActions: BulkAction[] = [
    {
      id: 'bulk-void',
      label: 'Void Terpilih',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      variant: 'destructive',
      permission: 'cash_bank.receipts.delete',
      onClick: (ids) => {
        const eligible = rows.filter((receipt) => ids.includes(String(receipt.id)) && receipt.status !== 'void')
        if (eligible.length === 0) {
          toast.warning('Dokumen yang dipilih tidak bisa di-void.')
          return
        }
        setBulkVoidIds(eligible.map((receipt) => String(receipt.id)))
        setBulkVoidOpen(true)
      },
    },
  ]
  const bulkActions: BulkAction[] = [...voidActions, bulkDelete.action]

  const handleBulkVoid = async (reason: string) => {
    const selectedReceipts = rows.filter((receipt) => bulkVoidIds.includes(String(receipt.id)))
    if (selectedReceipts.length === 0) {
      toast.warning('Tidak ada penerimaan kas valid untuk di-void.')
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      return
    }

    try {
      const results = await Promise.allSettled(
        selectedReceipts.map((receipt) => voidReceipt.mutateAsync({ id: Number(receipt.id), reason })),
      )
      const successCount = results.filter((result) => result.status === 'fulfilled').length
      const failureCount = results.length - successCount
      const failureDetail = getBulkFailureDetail(results)

      if (failureCount === 0) {
        toast.success(`${successCount} penerimaan kas berhasil di-void.`)
      } else if (successCount === 0) {
        toast.error(`Gagal void ${failureCount} penerimaan kas.${failureDetail ? ` ${failureDetail}` : ''}`)
      } else {
        toast.warning(`${successCount} penerimaan kas berhasil di-void, ${failureCount} gagal.${failureDetail ? ` ${failureDetail}` : ''}`)
      }
    } catch (bulkError) {
      toast.error(getApiErrorMessage(bulkError, 'Gagal memproses bulk void.'))
    } finally {
      setBulkVoidOpen(false)
      setBulkVoidIds([])
      setSelectedRows([])
    }
  }

  const columns: ColumnDef<CashReceipt>[] = [
    {
      id: 'number',
      header: 'Nomor',
      size: 140,
      sortable: true,
      sortKey: 'receipt_number',
      meta: { sticky: true, stickyLeft: 32 },
      cell: ({ original }) => (
        <div className="min-w-0">
          <button type="button" onClick={() => openRecordTab({ label: original.number, path: `/cash-bank/cash-receipts/${original.id}` })} className="font-medium text-[#5c9ead] hover:underline">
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
    { id: 'date', header: 'Tanggal', size: 110, sortable: true, sortKey: 'receipt_date', cell: ({ original }) => formatDate(original.receipt_date) },
    {
      id: 'notes',
      header: 'Catatan',
      size: 200,
      cell: ({ original }) => (
        <span className="block max-w-[200px] truncate" title={original.notes ?? undefined}>
          {original.notes ?? '-'}
        </span>
      ),
    },
    { id: 'amount', header: 'Jumlah', size: 140, sortable: true, sortKey: 'amount', meta: { className: 'tabular-nums text-right' }, cell: ({ original }) => formatCurrency(original.amount) },
    {
      id: 'created_by',
      header: 'Dibuat Oleh',
      size: 90,
      cell: ({ original }) => (
        <span className="block max-w-[90px] truncate text-[#64748b]" title={original.created_by_name ?? undefined}>
          {original.created_by_name ?? '-'}
        </span>
      ),
    },
  ]

  const sidebar = (
    <FilterSidebar
      activeCount={activeFilters}
      onReset={() => {
        setFilterStatuses([])
        setDateRange({ from: '', to: '' })
        setAmountRange(EMPTY_AMOUNT_RANGE)
        setSort({ key: 'receipt_date', direction: 'desc' })
        resetSelection()
      }}
    >
      <div className="border-b border-[#f1f5f9] px-4 py-3">
        <ListSearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari penerimaan kas..."
          hint="Mencari di nomor dokumen, nomor bukti, dan catatan."
          className="w-full max-w-none"
        />
      </div>
      <MultiCheckboxFilter
        title="Status"
        options={STATUSES.map((status) => ({ value: status, label: status }))}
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
    </FilterSidebar>
  )

  return (
    <>
      <WorkspaceLayout
        title="Penerimaan Lainnya"
        breadcrumb={[{ label: 'Kas & Bank' }, { label: 'Penerimaan Lainnya' }]}
        sidebar={sidebar}
        action={
          <>
            <ListExportButton permission="cash_bank.receipts.export"
              filename="penerimaan-kas"
              sheetName="Penerimaan Lainnya"
              columns={EXPORT_COLUMNS}
              totalRows={data?.meta.total}
              fetchPage={(exportPage, exportPerPage) => cashReceiptApi.list({ ...listParams, page: exportPage, per_page: exportPerPage })}
            />
            <PermissionGuard permission="cash_bank.receipts.create">
              <Button className="h-8 bg-[#e39774] px-3 text-[13px] hover:bg-[#d4845e]" onClick={() => openRecordTab({ label: 'Penerimaan Baru', path: '/cash-bank/cash-receipts/create' })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Buat Penerimaan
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
          sort={sort}
          onSortChange={toggleSort}
          selectedRows={selectedRows}
          onRowSelect={setSelectedRows}
          bulkActions={bulkActions}
          emptyTitle="Belum ada penerimaan kas"
          emptyDescription="Catat penerimaan kas atau transfer masuk."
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
        isLoading={voidReceipt.isPending}
      />
      {bulkDelete.dialog}
    </>
  )
}
