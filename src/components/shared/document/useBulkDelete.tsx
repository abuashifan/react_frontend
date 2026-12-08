import { useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import type { BulkAction } from '@/components/shared/table/BulkActionBar'
import { useToast } from '@/hooks/useToast'
import { getBulkFailureDetail } from '@/lib/apiError'
import { useTransactionEditMode } from '@/modules/settings/hooks/useTransactionEditMode'
import { DeleteDocumentDialog } from './DeleteDocumentDialog'

interface UseBulkDeleteOptions<T> {
  /** Baris yang sedang tampil di daftar (bukan seluruh data server). */
  rows: T[]
  getId: (row: T) => number | string
  getNumber: (row: T) => string
  getStatus: (row: T) => string
  /** Mutasi `remove` dari hook modulnya ({ id, reason }). */
  remove: { mutateAsync: (variables: { id: number; reason?: string }) => Promise<unknown>; isPending: boolean }
  /** Izin hapus modulnya, mis. `sales.invoices.delete`. */
  permission: string
  /** Nama dokumen untuk pesan, huruf kecil: "faktur penjualan". */
  noun: string
  /** Status yang tetap boleh dihapus di mode Lock (bawaan: draft). Mode Open mengizinkan semua status kecuali void. */
  lockChangeable?: string[]
  /** true bila dokumen di status ini sudah berefek (jurnal/stok) sehingga hapus meminta alasan. */
  hasEffects?: (status: string) => boolean
  /** Dipanggil setelah selesai, mis. untuk mengosongkan pilihan baris. */
  onDone: () => void
}

/**
 * Aksi massal "Hapus Terpilih" untuk halaman daftar dokumen.
 *
 * Mengikuti aturan mode ubah transaksi yang sama dengan tombol Hapus di halaman
 * dokumen: Lock hanya status `lockChangeable`, Open semua status kecuali void.
 * Dokumen yang tertaut transaksi lain tetap ditolak backend; alasannya
 * ditampilkan di pesan hasil.
 */
export function useBulkDelete<T>({
  rows,
  getId,
  getNumber,
  getStatus,
  remove,
  permission,
  noun,
  lockChangeable = ['draft'],
  hasEffects = () => false,
  onDone,
}: UseBulkDeleteOptions<T>): { action: BulkAction; dialog: ReactNode } {
  const { toast } = useToast()
  const { isOpen: isOpenMode, canChange } = useTransactionEditMode()
  const [pendingIds, setPendingIds] = useState<number[]>([])
  const [skipped, setSkipped] = useState(0)

  const finish = () => {
    setPendingIds([])
    setSkipped(0)
    onDone()
  }

  const action: BulkAction = {
    id: 'bulk-delete',
    label: 'Hapus Terpilih',
    icon: <Trash2 className="h-3.5 w-3.5" />,
    variant: 'destructive',
    permission,
    onClick: (ids) => {
      const selected = rows.filter((row) => ids.includes(String(getId(row))))
      const eligible = selected.filter((row) => canChange(getStatus(row), lockChangeable))
      if (eligible.length === 0) {
        toast.warning(
          isOpenMode
            ? `${noun[0].toUpperCase()}${noun.slice(1)} yang dipilih tidak bisa dihapus.`
            : `Mode Lock: ${noun} yang sudah diproses tidak bisa dihapus. Batalkan atau void dulu, atau ubah ke mode Open di Pengaturan → Transaksi.`,
        )
        return
      }
      setSkipped(selected.length - eligible.length)
      setPendingIds(eligible.map((row) => Number(getId(row))))
    },
  }

  const pendingRows = rows.filter((row) => pendingIds.includes(Number(getId(row))))

  const confirm = async (reason?: string) => {
    const results = await Promise.allSettled(pendingIds.map((id) => remove.mutateAsync({ id, reason })))
    const done = results.filter((result) => result.status === 'fulfilled').length
    const failed = results.length - done
    const detail = getBulkFailureDetail(results)
    const skippedNote = skipped > 0 ? ` ${skipped} dilewati karena statusnya tidak bisa dihapus.` : ''

    if (failed === 0) toast.success(`${done} ${noun} dihapus.${skippedNote}`)
    else if (done === 0) toast.error(`Gagal menghapus ${failed} ${noun}.${detail ? ` ${detail}` : ''}`)
    else toast.warning(`${done} ${noun} dihapus, ${failed} gagal.${detail ? ` ${detail}` : ''}${skippedNote}`)
    finish()
  }

  const dialog = (
    <DeleteDocumentDialog
      isOpen={pendingIds.length > 0}
      onClose={finish}
      onConfirm={(reason) => void confirm(reason)}
      documentNumber={pendingRows.length === 1 ? getNumber(pendingRows[0]) : `${pendingIds.length} dokumen terpilih`}
      hasEffects={pendingRows.some((row) => hasEffects(getStatus(row)))}
      isLoading={remove.isPending}
    />
  )

  return { action, dialog }
}
