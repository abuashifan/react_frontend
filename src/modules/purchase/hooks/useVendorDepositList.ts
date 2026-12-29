import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { DepositRefundPayload } from '@/types/deposit.types'
import { vendorDepositApi } from '../services/vendorDepositApi'
import { fromVendorDepositResponse } from '../services/vendorDepositAdapter'
import type { VendorDepositListParams, CreateVendorDepositPayload } from '../types/vendorDeposit.types'

const QK = {
  list: (p: VendorDepositListParams) => ['purchase', 'vendor-deposits', p] as const,
  detail: (id: number) => ['purchase', 'vendor-deposits', id] as const,
}

export function useVendorDepositList(params: VendorDepositListParams) {
  return useQuery({ queryKey: QK.list(params), queryFn: () => vendorDepositApi.list(params), select: (res) => ({ ...res, data: res.data.map(fromVendorDepositResponse) }) })
}

export function useVendorDeposit(id?: number) {
  return useQuery({
    queryKey: QK.detail(id!),
    queryFn: () => vendorDepositApi.get(id!),
    enabled: !!id,
    select: (res) => ({ ...res, data: fromVendorDepositResponse(res.data) }),
  })
}

export function useVendorDepositMutations() {
  const qc = useQueryClient()
  // Dokumen saling bergantung (mis. hapus pengiriman mengubah status pesanan): segarkan seluruh modul.
  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['purchase'] }),
    qc.invalidateQueries({ queryKey: ['reports'] }),
  ])

  return {
    create: useMutation({ mutationFn: (p: CreateVendorDepositPayload) => vendorDepositApi.create(p), onSuccess: invalidate }),
    post: useMutation({ mutationFn: (id: number) => vendorDepositApi.post(id), onSuccess: invalidate }),
    void: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => vendorDepositApi.void(id, reason), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: CreateVendorDepositPayload }) => vendorDepositApi.update(id, payload), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: ({ id, reason }: { id: number; reason?: string }) => vendorDepositApi.remove(id, reason), onSuccess: invalidate }),
    refund: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: DepositRefundPayload }) => vendorDepositApi.refund(id, payload), onSuccess: invalidate }),
    voidRefund: useMutation({ mutationFn: ({ id, refundId, reason }: { id: number; refundId: number; reason: string }) => vendorDepositApi.voidRefund(id, refundId, reason), onSuccess: invalidate }),
    voidAllocation: useMutation({ mutationFn: ({ id, allocationId, reason }: { id: number; allocationId: number; reason: string }) => vendorDepositApi.voidAllocation(id, allocationId, reason), onSuccess: invalidate }),
    allocate: useMutation({
      mutationFn: ({ depositId, billId, payload }: { depositId: number; billId: number; payload: { amount: number; allocation_date?: string } }) => vendorDepositApi.allocateToBill(depositId, billId, payload),
      onSuccess: invalidate,
    }),
  }
}
