import { useQuery } from '@tanstack/react-query'
import { controlAccountApi } from '../services/controlAccountApi'

/** Akun utang dan piutang usaha perusahaan aktif. */
export function useControlAccounts() {
  const { data } = useQuery({
    queryKey: ['accounting', 'control-accounts'],
    queryFn: controlAccountApi.list,
    staleTime: 5 * 60_000,
  })
  return data?.data
}
