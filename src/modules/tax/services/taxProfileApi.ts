import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { TaxProfile, TaxProfileData, TaxRule } from '../types/tax.types'

export const taxProfileApi = {
  get: () => http.get<unknown, ApiResponse<TaxProfileData>>('/tax/profile'),
  update: (payload: TaxProfile) => http.put<unknown, ApiResponse<TaxProfileData>>('/tax/profile', payload),
  rules: () => http.get<unknown, ApiResponse<TaxRule[]>>('/tax/rules'),
}
