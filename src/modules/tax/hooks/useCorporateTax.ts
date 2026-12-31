import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { corporateTaxApi } from '../services/corporateTaxApi'
import { TAX_CALENDAR_KEY } from './useTaxCalendar'
import type { CorporateEntryPayload, CorporateSettings, FiscalAccountChoice, FiscalAssetChoice, FiscalLossPayload } from '../types/corporateTax.types'
import type { TaxPaymentPayload } from '../types/umkmTax.types'

const CORPORATE_KEY = ['tax', 'corporate']

export function useCorporateYear(year: number) {
  return useQuery({ queryKey: [...CORPORATE_KEY, year], queryFn: () => corporateTaxApi.year(year) })
}

/** Rugi, angsuran, dan pilihan akun satu tahun memengaruhi tahun lain, jadi semuanya dimuat ulang. */
function useCorporateMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: CORPORATE_KEY }), queryClient.invalidateQueries({ queryKey: TAX_CALENDAR_KEY })]) })
}

export const useSaveCorporateSettings = (year: number) => useCorporateMutation((payload: CorporateSettings) => corporateTaxApi.saveSettings(year, payload))
export const useSaveFiscalAccounts = (year: number) => useCorporateMutation((accounts: FiscalAccountChoice[]) => corporateTaxApi.saveAccounts(year, accounts))
export const useSaveFiscalAssets = (year: number) => useCorporateMutation((assets: FiscalAssetChoice[]) => corporateTaxApi.saveAssets(year, assets))
export const useSaveFiscalLosses = (year: number) => useCorporateMutation((losses: FiscalLossPayload[]) => corporateTaxApi.saveLosses(year, losses))
export const useSaveCorporateEntry = (year: number, id: number | null) => useCorporateMutation((payload: CorporateEntryPayload) => corporateTaxApi.saveEntry(year, id, payload))
export const useDeleteCorporateEntry = (year: number) => useCorporateMutation((id: number) => corporateTaxApi.deleteEntry(year, id))
export const usePostCorporateYear = (year: number) => useCorporateMutation((_: void) => corporateTaxApi.post(year))
export const useRecalculateCorporateYear = (year: number) => useCorporateMutation((_: void) => corporateTaxApi.recalculate(year))
export const useVoidCorporateYear = (year: number) => useCorporateMutation((reason: string) => corporateTaxApi.void(year, reason))
export const usePayCorporateYear = (year: number) => useCorporateMutation((payload: TaxPaymentPayload) => corporateTaxApi.pay(year, payload))
export const usePayInstallment = (period: string) => useCorporateMutation((payload: TaxPaymentPayload) => corporateTaxApi.payInstallment(period, payload))
export const useVoidCorporatePayment = () => useCorporateMutation(({ id, reason }: { id: number; reason: string }) => corporateTaxApi.voidPayment(id, reason))
