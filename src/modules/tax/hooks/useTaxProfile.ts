import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePermission } from '@/hooks/usePermission'
import { authApi } from '@/modules/auth/services/authApi'
import { useAuthStore } from '@/stores/useAuthStore'
import type { TaxProfile } from '../types/tax.types'
import { taxProfileApi } from '../services/taxProfileApi'

const TAX_PROFILE_KEY = ['tax', 'profile']

export function useTaxProfile() {
  const query = useQuery({ queryKey: TAX_PROFILE_KEY, queryFn: taxProfileApi.get })
  const known = usePermission().hasFeature('tax_income')
  const active = query.data?.data.addon.active

  // Izin hanya dibaca saat perusahaan dipilih. Bila add-on baru diaktifkan atau
  // baru habis, muat ulang supaya tombolnya ikut tanpa harus login lagi.
  useEffect(() => {
    if (active === undefined || active === known) return
    authApi.permissions()
      .then(({ data }) => useAuthStore.getState().setPermissions(data.permissions, data.plan_features))
      .catch(() => undefined)
  }, [active, known])

  return query
}

export function useUpdateTaxProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: TaxProfile) => taxProfileApi.update(payload),
    onSuccess: (response) => {
      queryClient.setQueryData(TAX_PROFILE_KEY, response)
      // Bentuk usaha dan skema mengubah cara menghitung PPh final.
      void queryClient.invalidateQueries({ queryKey: ['tax', 'umkm'] })
    },
  })
}

export function useTaxRules() {
  return useQuery({ queryKey: ['tax', 'rules'], queryFn: taxProfileApi.rules })
}
