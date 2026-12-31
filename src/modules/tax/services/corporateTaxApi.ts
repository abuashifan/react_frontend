import axios from 'axios'
import { http } from '@/services/http'
import { useAuthStore } from '@/stores/useAuthStore'
import { saveBlob } from '@/lib/downloadText'
import type { ApiResponse } from '@/types/api.types'
import type {
  CorporateEntryPayload, CorporateSettings, CorporateYear, FiscalAccountChoice, FiscalAssetChoice, FiscalLossPayload,
} from '../types/corporateTax.types'
import type { TaxPaymentPayload } from '../types/umkmTax.types'

const BASE = '/tax/corporate'
type YearResponse = Promise<ApiResponse<CorporateYear>>

export const corporateTaxApi = {
  year: (year: number): YearResponse => http.get(`${BASE}/${year}`),
  saveSettings: (year: number, payload: CorporateSettings): YearResponse => http.put(`${BASE}/${year}`, payload),
  saveAccounts: (year: number, accounts: FiscalAccountChoice[]): YearResponse => http.put(`${BASE}/${year}/accounts`, { accounts }),
  saveAssets: (year: number, assets: FiscalAssetChoice[]): YearResponse => http.put(`${BASE}/${year}/assets`, { assets }),
  saveLosses: (year: number, losses: FiscalLossPayload[]): YearResponse => http.put(`${BASE}/${year}/losses`, { losses }),
  saveEntry: (year: number, id: number | null, payload: CorporateEntryPayload): YearResponse =>
    id === null ? http.post(`${BASE}/${year}/entries`, payload) : http.put(`${BASE}/${year}/entries/${id}`, payload),
  deleteEntry: (year: number, id: number): YearResponse => http.delete(`${BASE}/${year}/entries/${id}`),
  post: (year: number): YearResponse => http.post(`${BASE}/${year}/post`),
  recalculate: (year: number): YearResponse => http.post(`${BASE}/${year}/recalculate`),
  void: (year: number, reason: string): YearResponse => http.post(`${BASE}/${year}/void`, { reason }),
  pay: (year: number, payload: TaxPaymentPayload): YearResponse => http.post(`${BASE}/${year}/payments`, payload),
  payInstallment: (period: string, payload: TaxPaymentPayload): YearResponse => http.post(`${BASE}/installments/${period}/payments`, payload),
  voidPayment: (paymentId: number, reason: string): YearResponse => http.post(`${BASE}/payments/${paymentId}/void`, { reason }),

  /** Interceptor `http` mengubah semua respons menjadi JSON, jadi berkas diambil lewat axios langsung. */
  async downloadWorksheet(year: number): Promise<void> {
    const { token, activeCompanyId } = useAuthStore.getState()
    const response = await axios.get<Blob>(`${import.meta.env.VITE_API_BASE_URL}/api${BASE}/${year}/export`, {
      responseType: 'blob',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(activeCompanyId ? { 'X-Company-ID': String(activeCompanyId) } : {}),
      },
    })
    saveBlob(response.data, `kertas-kerja-pph-badan-${year}.xlsx`)
  },
}
