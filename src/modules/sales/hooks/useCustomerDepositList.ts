import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { DepositRefundPayload } from '@/types/deposit.types'
import { customerDepositApi } from '../services/customerDepositApi'
import type { CustomerDepositListParams, CreateCustomerDepositPayload, AllocateDepositPayload } from '../types/customerDeposit.types'

const QK = {
  list: (p: CustomerDepositListParams) => ['sales', 'customer-deposits', p] as const,
  detail: (id: number) => ['sales', 'customer-deposits', id] as const,
}

export function useCustomerDepositList(params: CustomerDepositListParams) {
  return useQuery({ queryKey: QK.list(params), queryFn: () => customerDepositApi.list(params) })
}

export function useCustomerDeposit(id?: number) {
  return useQuery({
    queryKey: QK.detail(id!),
    queryFn: () => customerDepositApi.get(id!),
    enabled: !!id,
  })
}

export function useCustomerDepositMutations() {
  const qc = useQueryClient()
  // Dokumen saling bergantung (mis. hapus pengiriman mengubah status pesanan): segarkan seluruh modul.
  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['sales'] }),
    qc.invalidateQueries({ queryKey: ['reports'] }),
  ])

  return {
    create: useMutation({ mutationFn: (p: CreateCustomerDepositPayload) => customerDepositApi.create(p), onSuccess: invalidate }),
    post: useMutation({ mutationFn: (id: number) => customerDepositApi.post(id), onSuccess: invalidate }),
    void: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => customerDepositApi.void(id, reason), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: CreateCustomerDepositPayload }) => customerDepositApi.update(id, payload), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: ({ id, reason }: { id: number; reason?: string }) => customerDepositApi.remove(id, reason), onSuccess: invalidate }),
    refund: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: DepositRefundPayload }) => customerDepositApi.refund(id, payload), onSuccess: invalidate }),
    voidRefund: useMutation({ mutationFn: ({ id, refundId, reason }: { id: number; refundId: number; reason: string }) => customerDepositApi.voidRefund(id, refundId, reason), onSuccess: invalidate }),
    voidAllocation: useMutation({ mutationFn: ({ id, allocationId, reason }: { id: number; allocationId: number; reason: string }) => customerDepositApi.voidAllocation(id, allocationId, reason), onSuccess: invalidate }),
    allocate: useMutation({
      mutationFn: ({ depositId, invoiceId, payload }: { depositId: number; invoiceId: number; payload: AllocateDepositPayload }) =>
        customerDepositApi.allocateToInvoice(depositId, invoiceId, payload),
      onSuccess: invalidate,
    }),
  }
}
