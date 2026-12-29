import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateTaxPayload, TaxRatePayload, UpdateTaxPayload } from '@/types/tax.types'
import { taxApi } from '../services/taxApi'
import { COMPANY_SETTINGS_KEY } from './useCompanySettings'

// Di bawah kunci pengaturan perusahaan supaya ikut disegarkan saat status PKP diubah.
export const TAXES_KEY = [...COMPANY_SETTINGS_KEY, 'taxes']

export function useTaxes() {
  return useQuery({ queryKey: TAXES_KEY, queryFn: taxApi.get })
}

export function useTaxMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => void queryClient.invalidateQueries({ queryKey: TAXES_KEY })
  return {
    create: useMutation({ mutationFn: (payload: CreateTaxPayload) => taxApi.create(payload), onSuccess }),
    update: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: UpdateTaxPayload }) => taxApi.update(id, payload), onSuccess }),
    addRate: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: TaxRatePayload }) => taxApi.addRate(id, payload), onSuccess }),
    deleteRate: useMutation({ mutationFn: ({ id, rateId }: { id: number; rateId: number }) => taxApi.deleteRate(id, rateId), onSuccess }),
  }
}
