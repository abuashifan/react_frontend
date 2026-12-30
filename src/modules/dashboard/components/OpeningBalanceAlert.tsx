import { formatCurrency } from '@/lib/utils'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { useOBStatus } from '@/modules/opening-balance/hooks/useOpeningBalance'
import { DashboardAlert } from './DashboardAlert'

/**
 * Dua hal soal saldo awal yang harus terlihat tanpa dicari — Fase 8.
 *
 * 1. **Perantara belum ditutup.** Selama saldonya bukan nol, neraca memuat pos
 *    "Saldo Awal (Perantara)" yang bukan akun sungguhan. Ia gampang terlupakan
 *    justru karena laporannya tetap seimbang.
 * 2. **Kartu aset belum sama dengan buku besarnya.** Ini bukan galat — aset
 *    boleh didaftarkan sebagian — tapi orang yang menunda pendaftaran sisanya
 *    perlu diingatkan bahwa masih ada yang menunggu.
 *
 * Diam sepenuhnya saat keduanya beres, dan saat perusahaan memang belum punya
 * saldo awal sama sekali.
 */
export function OpeningBalanceAlert() {
  const { data, isSuccess } = useOBStatus()
  const openTab = useOpenPrimaryTab()

  if (!isSuccess) return null

  const status = data.data
  const clearingOpen = status.journal_count > 0 && Math.abs(status.clearing_balance) >= 0.01
  const registerDiffers = status.fixed_asset_reconciliation.has_difference

  if (!clearingOpen && !registerDiffers) return null

  const openBoard = () =>
    openTab({
      id: 'accounting-opening-balance',
      menuKey: 'opening-balance',
      label: 'Saldo Awal',
      module: 'accounting',
      path: '/opening-balance',
    })

  return (
    <DashboardAlert title="Saldo awal belum selesai" actionLabel="Buka Saldo Awal" onAction={openBoard}>
      {clearingOpen && (
        <li>
          Akun perantara masih {formatCurrency(Math.abs(status.clearing_balance))} dan belum
          ditutup ke ekuitas.
        </li>
      )}
      {registerDiffers && (
        <li>Saldo akun aset tetap belum sama dengan kartu aset yang terdaftar.</li>
      )}
    </DashboardAlert>
  )
}
