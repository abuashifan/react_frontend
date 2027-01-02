import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { umkmTaxApi } from '../services/umkmTaxApi'
import { TAX_CALENDAR_KEY } from './useTaxCalendar'
import type { RevenueAccountChoice, TurnoverLine, UmkmMonthPayload, UmkmSettledMonth, TaxPaymentPayload, UmkmYearPayload } from '../types/umkmTax.types'

const UMKM_KEY = ['tax', 'umkm']

export function useUmkmYear(year: number) {
  return useQuery({ queryKey: [...UMKM_KEY, year], queryFn: () => umkmTaxApi.year(year) })
}

export function useUmkmMonth(period: string) {
  return useQuery({ queryKey: [...UMKM_KEY, period], queryFn: () => umkmTaxApi.month(period) })
}

export function useTurnoverTransactions(period: string, line: TurnoverLine, accountId: number) {
  return useQuery({
    queryKey: [...UMKM_KEY, period, 'transactions', line, accountId],
    queryFn: () => umkmTaxApi.transactions(period, line, accountId),
  })
}

/** Omzet dihitung kumulatif, jadi satu perubahan bisa mengubah bulan lain: semua data PPh final dimuat ulang. */
function useUmkmMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: UMKM_KEY }), queryClient.invalidateQueries({ queryKey: TAX_CALENDAR_KEY })]) })
}

export const useSaveUmkmYear = (year: number) => useUmkmMutation((payload: UmkmYearPayload) => umkmTaxApi.saveYear(year, payload))
export const useSaveRevenueAccounts = () => useUmkmMutation((accounts: RevenueAccountChoice[]) => umkmTaxApi.saveAccounts(accounts))
export const useSaveUmkmMonth = (period: string) => useUmkmMutation((payload: UmkmMonthPayload) => umkmTaxApi.saveMonth(period, payload))
export const useSettleUmkmMonths = (year: number) => useUmkmMutation((months: UmkmSettledMonth[]) => umkmTaxApi.settle(year, months))
export const usePostUmkmMonth = (period: string) => useUmkmMutation((_: void) => umkmTaxApi.post(period))
export const useRecalculateUmkmMonth = (period: string) => useUmkmMutation((_: void) => umkmTaxApi.recalculate(period))
export const useVoidUmkmMonth = (period: string) => useUmkmMutation((reason: string) => umkmTaxApi.void(period, reason))
export const usePayUmkmMonth = (period: string) => useUmkmMutation((payload: TaxPaymentPayload) => umkmTaxApi.pay(period, payload))
export const useVoidUmkmPayment = () => useUmkmMutation(({ id, reason }: { id: number; reason: string }) => umkmTaxApi.voidPayment(id, reason))
