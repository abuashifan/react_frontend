import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { TaxProfile, TaxProfileData, TaxRule, TaxSetupGuide } from '../types/tax.types'

export const taxProfileApi = {
  get: () => http.get<unknown, ApiResponse<TaxProfileData>>('/tax/profile'),
  update: (payload: TaxProfile) => http.put<unknown, ApiResponse<TaxProfileData>>('/tax/profile', payload),
  /** Tanpa tahun, server memilih tahun pajak yang masih dikerjakan. */
  setup: (year: number | null) => http.get<unknown, ApiResponse<TaxSetupGuide>>(year === null ? '/tax/setup' : `/tax/setup/${year}`),
  rules: () => http.get<unknown, ApiResponse<TaxRule[]>>('/tax/rules'),
}
