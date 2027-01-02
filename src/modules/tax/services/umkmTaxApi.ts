import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type {
  RevenueAccountChoice, TurnoverLine, TurnoverTransaction, UmkmMonth, UmkmMonthPayload, UmkmSettledMonth, TaxPaymentPayload, UmkmYear, UmkmYearPayload,
} from '../types/umkmTax.types'

const BASE = '/tax/umkm'

export const umkmTaxApi = {
  year: (year: number) => http.get<unknown, ApiResponse<UmkmYear>>(`${BASE}/${year}`),
  month: (period: string) => http.get<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}`),
  transactions: (period: string, line: TurnoverLine, accountId: number) =>
    http.get<unknown, ApiResponse<TurnoverTransaction[]>>(`${BASE}/${period}/transactions`, { params: { line, account_id: accountId } }),
  saveYear: (year: number, payload: UmkmYearPayload) => http.put<unknown, ApiResponse<UmkmYear>>(`${BASE}/${year}`, payload),
  saveMonth: (period: string, payload: UmkmMonthPayload) => http.put<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}`, payload),
  saveAccounts: (accounts: RevenueAccountChoice[]) => http.put<unknown, ApiResponse<null>>(`${BASE}/accounts`, { accounts }),
  settle: (year: number, months: UmkmSettledMonth[]) => http.put<unknown, ApiResponse<UmkmYear>>(`${BASE}/${year}/settled`, { months }),
  post: (period: string) => http.post<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}/post`),
  recalculate: (period: string) => http.post<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}/recalculate`),
  void: (period: string, reason: string) => http.post<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}/void`, { reason }),
  pay: (period: string, payload: TaxPaymentPayload) => http.post<unknown, ApiResponse<UmkmMonth>>(`${BASE}/${period}/payments`, payload),
  voidPayment: (paymentId: number, reason: string) => http.post<unknown, ApiResponse<UmkmMonth>>(`${BASE}/payments/${paymentId}/void`, { reason }),
}
