import { useState, type ReactNode } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useIsMobile } from '@/hooks/useIsMobile'
import { SourceDocumentDialog, SourceNotification } from './SourceDocumentDialogs'
import { countText, joinNatural, sourceName } from './sourceDocumentText'
import type { SourceConvertOption } from './sourceConvert'

interface UseSourceDocumentsOptions {
  /** Hanya aktif di form buat-baru. */
  enabled: boolean
  sources: SourceConvertOption[]
  /** Nama dokumen yang dibuat, mis. "Faktur Penjualan". */
  targetLabel: string
  /** Rute tab buat-baru yang diganti dengan dokumen hasil konversi. */
  createPath: string
  targetPath: (id: number) => string
  /** Sumber yang langsung dipilih, mis. dari tombol "Buat Pesanan Pembelian" di halaman Permintaan. */
  initial?: { key: string; id: number } | null
  /** Catatan tambahan di notifikasi, mis. cara penilaian bila dibuat tanpa dokumen sumber. */
  note?: string
  /**
   * Pelanggan/pemasok yang dipilih di form. Bila diisi (termasuk `null` = belum dipilih), dokumen
   * sumber disaring per pihak ini dan notifikasi baru muncul setelah pihaknya dipilih.
   * `undefined` = form tidak menyaring per pihak (notifikasi langsung muncul).
   */
  partyId?: number | null
  /** Sebutan pihak di teks notifikasi, mis. "pelanggan" atau "pemasok". */
  partyLabel?: string
}

/**
 * Ambil data dari dokumen sebelumnya untuk form buat-baru.
 *
 * Menggantikan panel "Ambil dari Dokumen Sebelumnya" yang selalu tampil di form.
 * Saat form buat-baru dibuka dan ada dokumen sumber yang masih bisa dipakai, muncul
 * notifikasi melayang. Form yang punya pelanggan/pemasok (`partyId`) menunggu pihak itu dipilih
 * dulu, lalu hanya menawarkan dokumen milik pihak tersebut. "Ya" membuka modal pemilih dokumen (lengkap dengan pratinjau
 * baris); "Tidak" menutup notifikasi dan form diisi manual. Pemilih bisa dibuka lagi
 * lewat `open` (tombol "Ambil dari Dokumen" di header form).
 *
 * Layar HP memakai tampilan alternatif tanpa lapisan melayang (bilah browser dan papan
 * ketik bisa menutupinya): banner dan panel pemilih tampil di dalam halaman, di tempat
 * `inline` diletakkan.
 *
 * Dokumen baru dibuat backend sebagai draft dari sumber yang dipilih, lalu tab
 * buat-baru diganti dengan dokumen itu untuk diperiksa dan diedit.
 */
export function useSourceDocuments({ enabled, sources, targetLabel, createPath, targetPath, initial, note, partyId, partyLabel }: UseSourceDocumentsOptions) {
  const isMobile = useIsMobile()
  const [phase, setPhase] = useState<'prompt' | 'dialog' | 'closed'>(initial ? 'dialog' : 'prompt')

  // Ganti pelanggan/pemasok = dokumen yang tersedia berbeda, jadi tawarkan lagi untuk pihak yang baru.
  const [trackedParty, setTrackedParty] = useState(partyId)
  if (trackedParty !== partyId) {
    setTrackedParty(partyId)
    setPhase('prompt')
  }

  const partyScoped = partyId !== undefined
  const open = enabled && sources.length > 0 && (!partyScoped || partyId !== null)
  const counts = useQueries({
    queries: sources.map((source) => ({
      queryKey: ['source-docs', 'open', targetLabel, source.key, partyId ?? null],
      queryFn: () => source.search('', partyId ?? null),
      enabled: open,
      staleTime: 15_000,
    })),
  })
  const sizes = counts.map((query) => query.data?.length ?? 0)
  const total = sizes.reduce((sum, size) => sum + size, 0)
  const available = open && total > 0

  let shown: ReactNode = null
  if (open && phase === 'prompt' && available) {
    const summary = joinNatural(
      sources.flatMap((source, index) => (sizes[index] > 0 ? [`${countText(sizes[index])} ${sourceName(source)}`] : [])),
    )
    shown = (
      <SourceNotification
        summary={summary}
        targetLabel={targetLabel}
        partyLabel={partyScoped ? partyLabel : undefined}
        note={note}
        inline={isMobile}
        onAccept={() => setPhase('dialog')}
        onDecline={() => setPhase('closed')}
      />
    )
  } else if (open && phase === 'dialog') {
    shown = (
      <SourceDocumentDialog
        sources={sources}
        sizes={sizes}
        targetLabel={targetLabel}
        createPath={createPath}
        targetPath={targetPath}
        initial={initial ?? null}
        partyId={partyId ?? null}
        inline={isMobile}
        onClose={() => setPhase('closed')}
      />
    )
  }

  // Di HP tidak ada lapisan melayang: notifikasi dan pemilih menyatu dengan halaman lewat `inline`
  // (taruh di atas isi form). Di tablet dan desktop keduanya melayang lewat `element`.
  return {
    element: isMobile ? null : shown,
    inline: isMobile ? shown : null,
    available,
    open: () => setPhase('dialog'),
  }
}
