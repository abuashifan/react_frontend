import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { CreateTaxPayload, Tax, TaxRatePayload, TaxSettings, UpdateTaxPayload } from '@/types/tax.types'

export const taxApi = {
  /** Terbuka untuk semua anggota perusahaan: form transaksi butuh tarifnya. */
  get: () => http.get<unknown, ApiResponse<TaxSettings>>('/settings/taxes'),
  create: (payload: CreateTaxPayload) => http.post<unknown, ApiResponse<Tax>>('/settings/taxes', payload),
  update: (id: number, payload: UpdateTaxPayload) => http.patch<unknown, ApiResponse<Tax>>(`/settings/taxes/${id}`, payload),
  addRate: (id: number, payload: TaxRatePayload) => http.post<unknown, ApiResponse<Tax>>(`/settings/taxes/${id}/rates`, payload),
  deleteRate: (id: number, rateId: number) => http.delete<unknown, ApiResponse<Tax>>(`/settings/taxes/${id}/rates/${rateId}`),
}
