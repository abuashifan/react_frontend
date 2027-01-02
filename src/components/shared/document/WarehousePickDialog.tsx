import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { gudangApi } from '@/modules/master-data/services/gudangApi'
import { getApiErrorMessage } from '@/lib/apiError'
import { useInitialWarehouse } from './useInitialWarehouse'

interface WarehousePickDialogProps {
  /** Dokumen yang akan dibuat, mis. "Penerimaan Barang". */
  targetLabel: string
  /** Sebutan gudangnya, mis. "Gudang Tujuan". */
  warehouseLabel: string
  description: string
  onClose: () => void
  /** Buat dokumennya; penolakan server ditampilkan di kolom gudang dan dialog tetap terbuka. */
  onConfirm: (warehouseId: number | null) => Promise<void>
}

/** Menanyakan gudang sebelum Penerimaan atau Pengiriman Barang dibuat dari pesanan. Render hanya saat dibuka. */
export function WarehousePickDialog({ targetLabel, warehouseLabel, description, onClose, onConfirm }: WarehousePickDialogProps) {
  const initial = useInitialWarehouse(true)
  const [picked, setPicked] = useState<number | null>()
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const warehouseId = picked === undefined ? initial?.id ?? null : picked

  const confirm = async () => {
    setError(undefined)
    setSubmitting(true)
    try {
      await onConfirm(warehouseId)
      onClose()
    } catch (confirmError) {
      setError(getApiErrorMessage(confirmError, `Gagal membuat ${targetLabel}.`))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !submitting && onClose()}>
      <DialogContent className="w-[calc(100vw-32px)] max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-semibold text-[#24323a]">Buat {targetLabel}</DialogTitle>
          <DialogDescription className="text-left text-[13px] text-[#64748b]">{description}</DialogDescription>
        </DialogHeader>
        <SearchableSelect
          cacheKey="warehouse"
          label={`${warehouseLabel} *`}
          value={warehouseId}
          onChange={(value) => { setPicked(value); setError(undefined) }}
          onSearch={gudangApi.search}
          placeholder="Pilih gudang..."
          error={error}
          selectedOptions={initial ? [{ value: initial.id, label: initial.name }] : []}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="h-8 px-4 text-[13px]">Batal</Button>
          <Button type="button" onClick={() => void confirm()} disabled={submitting} className="h-8 bg-[#5c9ead] px-4 text-[13px] text-white hover:bg-[#4a8593]">
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {submitting ? 'Memproses...' : `Buat ${targetLabel}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
