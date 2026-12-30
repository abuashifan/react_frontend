import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePermission } from '@/hooks/usePermission'
import { taxCalendarApi } from '../services/taxCalendarApi'
import type { TaxFilingKind, TaxFilingPayload } from '../types/taxCalendar.types'

export const TAX_CALENDAR_KEY = ['tax', 'calendar']

export function useTaxCalendar(year: number) {
  return useQuery({ queryKey: [...TAX_CALENDAR_KEY, year], queryFn: () => taxCalendarApi.year(year) })
}

/** Tenggat yang sudah lewat atau tinggal dua minggu. Hanya untuk perusahaan yang add-on Pajaknya aktif. */
export function useTaxReminders() {
  const { can, hasFeature } = usePermission()
  return useQuery({
    queryKey: [...TAX_CALENDAR_KEY, 'reminders'],
    queryFn: taxCalendarApi.reminders,
    enabled: can('tax.calendar.view') && hasFeature('tax_income'),
  })
}

function useFilingMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: TAX_CALENDAR_KEY }) })
}

export const useSaveTaxFiling = (kind: TaxFilingKind, period: string) => useFilingMutation((payload: TaxFilingPayload) => taxCalendarApi.saveFiling(kind, period, payload))
export const useRemoveTaxFiling = (kind: TaxFilingKind, period: string) => useFilingMutation((_: void) => taxCalendarApi.removeFiling(kind, period))
