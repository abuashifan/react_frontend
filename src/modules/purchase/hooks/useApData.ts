import { useQuery } from '@tanstack/react-query'
import { apApi } from '../services/apApi'
import type { ApLedgerParams } from '../types/ap.types'

export function useApVendorSummary() {
  return useQuery({ queryKey: ['purchase', 'ap', 'vendor-summary'], queryFn: apApi.vendorSummary })
}

export function useApAging() {
  return useQuery({ queryKey: ['purchase', 'ap', 'aging'], queryFn: apApi.aging })
}

export function useApReconciliation() {
  return useQuery({ queryKey: ['purchase', 'ap', 'reconciliation'], queryFn: apApi.reconciliation })
}

export function useVendorLedger(vendorId?: number | null, params?: ApLedgerParams) {
  return useQuery({
    queryKey: ['purchase', 'ap', 'vendor-ledger', vendorId, params],
    queryFn: () => apApi.vendorLedger(vendorId!, params),
    enabled: !!vendorId,
  })
}

export function useVendorBillHistory(vendorId?: number | null, params?: ApLedgerParams) {
  return useQuery({
    queryKey: ['purchase', 'ap', 'vendor-bill-history', vendorId, params],
    queryFn: () => apApi.vendorBillHistory(vendorId!, params),
    enabled: !!vendorId,
  })
}

export function useBillLedger(billId?: number | null, params?: ApLedgerParams) {
  return useQuery({
    queryKey: ['purchase', 'ap', 'bill-ledger', billId, params],
    queryFn: () => apApi.billLedger(billId!, params),
    enabled: !!billId,
  })
}
