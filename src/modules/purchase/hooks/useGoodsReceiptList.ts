import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { goodsReceiptApi } from '../services/goodsReceiptApi'
import { fromGoodsReceiptResponse } from '../services/goodsReceiptAdapter'
import type { GoodsReceiptListParams, CreateGoodsReceiptPayload } from '../types/goodsReceipt.types'

const QK = {
  list: (p: GoodsReceiptListParams) => ['purchase', 'goods-receipts', p] as const,
  detail: (id: number) => ['purchase', 'goods-receipts', id] as const,
}

export function useGoodsReceiptList(params: GoodsReceiptListParams) {
  return useQuery({
    queryKey: QK.list(params),
    queryFn: () => goodsReceiptApi.list(params),
    select: (res) => ({ ...res, data: res.data.map(fromGoodsReceiptResponse) }),
  })
}

export function useGoodsReceipt(id?: number) {
  return useQuery({
    queryKey: QK.detail(id!),
    queryFn: () => goodsReceiptApi.get(id!),
    enabled: !!id,
    select: (res) => ({ ...res, data: fromGoodsReceiptResponse(res.data) }),
  })
}

export function useGoodsReceiptMutations() {
  const qc = useQueryClient()
  // Dokumen saling bergantung (mis. hapus pengiriman mengubah status pesanan): segarkan seluruh modul.
  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['purchase'] }),
    qc.invalidateQueries({ queryKey: ['inventory'] }),
  ])

  return {
    create: useMutation({ mutationFn: (p: CreateGoodsReceiptPayload) => goodsReceiptApi.create(p), onSuccess: invalidate }),
    createFromPurchaseOrder: useMutation({ mutationFn: ({ id, warehouseId }: { id: number; warehouseId: number | null }) => goodsReceiptApi.createFromPurchaseOrder(id, warehouseId), onSuccess: invalidate }),
    receive: useMutation({ mutationFn: (id: number) => goodsReceiptApi.receive(id), onSuccess: invalidate }),
    cancel: useMutation({ mutationFn: (id: number) => goodsReceiptApi.cancel(id), onSuccess: invalidate }),
    void: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => goodsReceiptApi.void(id, reason), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, payload }: { id: number; payload: CreateGoodsReceiptPayload }) => goodsReceiptApi.update(id, payload), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: ({ id, reason }: { id: number; reason?: string }) => goodsReceiptApi.remove(id, reason), onSuccess: invalidate }),
  }
}
