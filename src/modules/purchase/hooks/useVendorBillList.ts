import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { vendorBillApi } from '../services/vendorBillApi'
import { fromVendorBillResponse } from '../services/vendorBillAdapter'
import type { VendorBillListParams, CreateVendorBillPayload, UpdateVendorBillPayload } from '../types/vendorBill.types'

const QK = {
  list: (p: VendorBillListParams) => ['purchase', 'bills', p] as const,
  detail: (id: number) => ['purchase', 'bills', id] as const,
}

export function useVendorBillList(params: VendorBillListParams) {
  return useQuery({
    queryKey: QK.list(params),
    queryFn: () => vendorBillApi.list(params),
    select: (res) => ({ ...res, data: res.data.map(fromVendorBillResponse) }),
  })
}

export function useVendorBill(id?: number) {
  return useQuery({
    queryKey: QK.detail(id!),
    queryFn: () => vendorBillApi.get(id!),
    enabled: !!id,
    select: (res) => ({ ...res, data: fromVendorBillResponse(res.data) }),
  })
}

export function useVendorBillMutations() {
  const qc = useQueryClient()
  // Dokumen saling bergantung (mis. hapus pengiriman mengubah status pesanan): segarkan seluruh modul.
  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['purchase'] }),
    qc.invalidateQueries({ queryKey: ['inventory'] }),
  ])

  return {
    create: useMutation({ mutationFn: (p: CreateVendorBillPayload) => vendorBillApi.create(p), onSuccess: invalidate }),
    createFromPurchaseOrder: useMutation({ mutationFn: (purchaseOrderId: number) => vendorBillApi.createFromPurchaseOrder(purchaseOrderId), onSuccess: invalidate }),
    createFromGoodsReceipt: useMutation({ mutationFn: (goodsReceiptId: number) => vendorBillApi.createFromGoodsReceipt(goodsReceiptId), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: UpdateVendorBillPayload }) => vendorBillApi.update(id, payload), onSuccess: invalidate }),
    approve: useMutation({ mutationFn: (id: number) => vendorBillApi.approve(id), onSuccess: invalidate }),
    post: useMutation({ mutationFn: (id: number) => vendorBillApi.post(id), onSuccess: invalidate }),
    void: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => vendorBillApi.void(id, reason), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: ({ id, reason }: { id: number; reason?: string }) => vendorBillApi.remove(id, reason), onSuccess: invalidate }),
  }
}
