import { downloadApiFile } from '@/lib/downloadApiFile'
import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { PayrollEmployeePayload, PayrollLinePayload, PayrollMonth, PayrollPostPayload, PayrollYear } from '../types/payrollTax.types'
import type { TaxPaymentPayload } from '../types/umkmTax.types'

const BASE = '/tax/payroll'
type YearResponse = Promise<ApiResponse<PayrollYear>>
type MonthResponse = Promise<ApiResponse<PayrollMonth>>

export const payrollTaxApi = {
  year: (year: number): YearResponse => http.get(`${BASE}/${year}`),
  saveEmployee: (year: number, id: number | null, payload: PayrollEmployeePayload): YearResponse =>
    id === null ? http.post(`${BASE}/${year}/employees`, payload) : http.put(`${BASE}/${year}/employees/${id}`, payload),
  deleteEmployee: (year: number, id: number): YearResponse => http.delete(`${BASE}/${year}/employees/${id}`),
  month: (period: string): MonthResponse => http.get(`${BASE}/${period}`),
  saveLine: (period: string, employeeId: number, payload: PayrollLinePayload): MonthResponse => http.put(`${BASE}/${period}/lines/${employeeId}`, payload),
  deleteLine: (period: string, employeeId: number): MonthResponse => http.delete(`${BASE}/${period}/lines/${employeeId}`),
  copyPrevious: (period: string): MonthResponse => http.post(`${BASE}/${period}/copy`),
  importFile: (period: string, file: File): MonthResponse => {
    const form = new FormData()
    form.append('file', file)
    return http.post(`${BASE}/${period}/import`, form)
  },
  post: (period: string, payload: PayrollPostPayload): MonthResponse => http.post(`${BASE}/${period}/post`, payload),
  void: (period: string, reason: string): MonthResponse => http.post(`${BASE}/${period}/void`, { reason }),
  pay: (period: string, payload: TaxPaymentPayload): MonthResponse => http.post(`${BASE}/${period}/payments`, payload),
  voidPayment: (paymentId: number, reason: string): MonthResponse => http.post(`${BASE}/payments/${paymentId}/void`, { reason }),
  downloadTemplate: (period: string) => downloadApiFile(`${BASE}/${period}/template`, `gaji-${period}.xlsx`),
  downloadYear: (year: number) => downloadApiFile(`${BASE}/${year}/export`, `pph-21-${year}.xlsx`),
}
