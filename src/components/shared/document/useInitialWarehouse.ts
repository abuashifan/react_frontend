import { useQuery } from '@tanstack/react-query'
import { gudangApi } from '@/modules/master-data/services/gudangApi'

/** Gudang yang terisi lebih dulu di dialog: gudang default, atau satu-satunya gudang aktif. Pengguna tetap bisa menggantinya. */
export function useInitialWarehouse(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['master-data', 'warehouses', 'initial'],
    queryFn: () => gudangApi.list({ is_active: true, page: 1, per_page: 2 }),
    enabled,
  })
  // Backend mengurutkan gudang default paling atas.
  const warehouses = data?.data ?? []
  return warehouses.find((item) => item.is_default) ?? (warehouses.length === 1 ? warehouses[0] : null)
}
