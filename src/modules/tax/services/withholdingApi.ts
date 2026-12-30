import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { TaxPaymentPayload } from '../types/umkmTax.types'
import type { WithholdingOptions, WithholdingProofPayload, WithholdingTaxType, WithholdingYear } from '../types/withholding.types'

const BASE = '/tax/withholdings'

export const withholdingApi = {
  options: (date: string, contactId?: number | null) =>
    http.get<unknown, ApiResponse<WithholdingOptions>>('/tax/withholding-options', { params: { date, contact_id: contactId ?? undefined } }),
  year: (year: number) => http.get<unknown, ApiResponse<WithholdingYear>>(`${BASE}/${year}`),
  saveProof: (id: number, payload: WithholdingProofPayload) => http.put<unknown, ApiResponse<WithholdingYear>>(`${BASE}/${id}/proof`, payload),
  pay: (period: string, type: WithholdingTaxType, payload: TaxPaymentPayload) =>
    http.post<unknown, ApiResponse<WithholdingYear>>(`${BASE}/${period}/${type}/payments`, payload),
  voidPayment: (paymentId: number, reason: string) => http.post<unknown, ApiResponse<WithholdingYear>>(`${BASE}/payments/${paymentId}/void`, { reason }),
}
