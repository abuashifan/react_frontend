import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { withholdingApi } from '../services/withholdingApi'
import { TAX_CALENDAR_KEY } from './useTaxCalendar'
import type { TaxPaymentPayload } from '../types/umkmTax.types'
import type { WithholdingProofPayload, WithholdingTaxType } from '../types/withholding.types'

const WITHHOLDING_KEY = ['tax', 'withholding']

/** Jenis PPh yang bisa dipotong pada tanggal dokumen, dan data kontak yang menentukan tarifnya. */
export function useWithholdingOptions(date: string | undefined, contactId?: number | null) {
  return useQuery({
    queryKey: [...WITHHOLDING_KEY, 'options', date, contactId ?? null],
    queryFn: () => withholdingApi.options(date as string, contactId),
    enabled: Boolean(date),
    placeholderData: keepPreviousData,
  })
}

export function useWithholdingYear(year: number) {
  return useQuery({ queryKey: [...WITHHOLDING_KEY, year], queryFn: () => withholdingApi.year(year) })
}

function useWithholdingMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: WITHHOLDING_KEY }), queryClient.invalidateQueries({ queryKey: TAX_CALENDAR_KEY })]) })
}

export const useSaveWithholdingProof = () => useWithholdingMutation(({ id, payload }: { id: number; payload: WithholdingProofPayload }) => withholdingApi.saveProof(id, payload))
export const usePayWithholding = (period: string, type: WithholdingTaxType) => useWithholdingMutation((payload: TaxPaymentPayload) => withholdingApi.pay(period, type, payload))
export const useVoidWithholdingPayment = () => useWithholdingMutation(({ id, reason }: { id: number; reason: string }) => withholdingApi.voidPayment(id, reason))
