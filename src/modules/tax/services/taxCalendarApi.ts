import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { TaxCalendar, TaxCalendarItem, TaxFilingKind, TaxFilingPayload } from '../types/taxCalendar.types'

const BASE = '/tax/calendar'

export const taxCalendarApi = {
  year: (year: number) => http.get<unknown, ApiResponse<TaxCalendar>>(`${BASE}/${year}`),
  reminders: () => http.get<unknown, ApiResponse<TaxCalendarItem[]>>(`${BASE}/reminders`),
  saveFiling: (kind: TaxFilingKind, period: string, payload: TaxFilingPayload) =>
    http.put<unknown, ApiResponse<TaxCalendar>>(`${BASE}/filings/${kind}/${period}`, payload),
  removeFiling: (kind: TaxFilingKind, period: string) => http.delete<unknown, ApiResponse<TaxCalendar>>(`${BASE}/filings/${kind}/${period}`),
}
