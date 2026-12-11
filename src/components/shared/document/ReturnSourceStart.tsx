import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface ReturnSourceStartProps {
  /** Jenis dokumen sumber di kalimat, mis. "faktur penjualan". */
  sourceName: string
  /** Hasil `useSourceDocuments`: pemilih dokumen sumber. */
  sourceDocs: { available: boolean; open: () => void; inline: ReactNode; element: ReactNode }
  /** Bahasa Indonesia sederhana: apa akibatnya kalau dokumen sumbernya belum ada. */
  emptyHint: string
}

/**
 * Layar awal retur baru. Retur tidak mungkin ada sebelum dokumen asalnya, jadi tidak ada form kosong:
 * pengguna memilih dokumen sumber dulu, retur dibuat dari barisnya (harga ikut dokumen sumber), lalu
 * pengguna hanya menentukan jumlah yang diretur. Pemilih terbuka sendiri sekali saat halaman dibuka.
 */
export function ReturnSourceStart({ sourceName, sourceDocs, emptyHint }: ReturnSourceStartProps) {
  const autoOpened = useRef(false)
  const { available, open } = sourceDocs

  useEffect(() => {
    if (available && !autoOpened.current) {
      autoOpened.current = true
      open()
    }
  }, [available, open])

  return (
    <div className="space-y-3">
      {sourceDocs.inline}
      <div className="rounded-lg border border-[#d9e2e5] bg-white p-5">
        <h2 className="text-[15px] font-semibold text-[#24323a]">Pilih {sourceName} yang diretur</h2>
        <p className="mt-1 max-w-[60ch] text-[13px] text-[#64748b]">
          Retur dibuat dari {sourceName}. Barang, harga, diskon, dan pajak ikut {sourceName} itu, jadi nilai retur selalu sama
          dengan yang ditagihkan. Kamu hanya mengisi jumlah barang yang dikembalikan.
        </p>
        {available ? (
          <Button type="button" className="mt-4" onClick={open}>
            Pilih {sourceName}
          </Button>
        ) : (
          <p className="mt-4 rounded-md bg-[#f1f5f9] px-3 py-2 text-[13px] text-[#475569]">{emptyHint}</p>
        )}
      </div>
      {sourceDocs.element}
    </div>
  )
}
