import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { payrollTaxApi } from '../services/payrollTaxApi'
import { TAX_CALENDAR_KEY } from './useTaxCalendar'
import type { PayrollEmployeePayload, PayrollLinePayload, PayrollPostPayload } from '../types/payrollTax.types'
import type { TaxPaymentPayload } from '../types/umkmTax.types'

const PAYROLL_KEY = ['tax', 'payroll']

export function usePayrollYear(year: number) {
  return useQuery({ queryKey: [...PAYROLL_KEY, year], queryFn: () => payrollTaxApi.year(year) })
}

export function usePayrollMonth(period: string) {
  return useQuery({ queryKey: [...PAYROLL_KEY, period], queryFn: () => payrollTaxApi.month(period) })
}

/** Pajak bulan terakhir bergantung pada bulan sebelumnya dan data karyawan, jadi semuanya dimuat ulang. */
function usePayrollMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: PAYROLL_KEY }), queryClient.invalidateQueries({ queryKey: TAX_CALENDAR_KEY })]) })
}

export const useSavePayrollEmployee = (year: number, id: number | null) => usePayrollMutation((payload: PayrollEmployeePayload) => payrollTaxApi.saveEmployee(year, id, payload))
export const useDeletePayrollEmployee = (year: number) => usePayrollMutation((id: number) => payrollTaxApi.deleteEmployee(year, id))
export const useSavePayrollLine = (period: string, employeeId: number) => usePayrollMutation((payload: PayrollLinePayload) => payrollTaxApi.saveLine(period, employeeId, payload))
export const useDeletePayrollLine = (period: string) => usePayrollMutation((employeeId: number) => payrollTaxApi.deleteLine(period, employeeId))
export const useCopyPayroll = (period: string) => usePayrollMutation((_: void) => payrollTaxApi.copyPrevious(period))
export const useImportPayroll = (period: string) => usePayrollMutation((file: File) => payrollTaxApi.importFile(period, file))
export const usePostPayroll = (period: string) => usePayrollMutation((payload: PayrollPostPayload) => payrollTaxApi.post(period, payload))
export const useVoidPayroll = (period: string) => usePayrollMutation((reason: string) => payrollTaxApi.void(period, reason))
export const usePayPayroll = (period: string) => usePayrollMutation((payload: TaxPaymentPayload) => payrollTaxApi.pay(period, payload))
export const useVoidPayrollPayment = () => usePayrollMutation(({ id, reason }: { id: number; reason: string }) => payrollTaxApi.voidPayment(id, reason))
