import { useQuery } from '@tanstack/react-query'
import { usePermission } from '@/hooks/usePermission'
import { fixedAssetApi } from '../services/fixedAssetApi'

/**
 * Pembelian aset (baris Faktur Pembelian) yang belum menjadi kartu aset aktif.
 * Selalu dibaca ulang saat halaman dibuka: faktur diposting di modul lain, jadi
 * simpanan lama bisa menampilkan pengingat yang sudah tidak berlaku.
 */
export function usePendingAssetPurchases({ billId, enabled = true }: { billId?: number; enabled?: boolean } = {}) {
  const { can } = usePermission()

  return useQuery({
    queryKey: ['fixed-assets', 'pending-purchases', billId ?? null],
    queryFn: async () => (await fixedAssetApi.pendingPurchases(billId)).data,
    enabled: enabled && can('fixed_assets.assets.view'),
    staleTime: 0,
  })
}
