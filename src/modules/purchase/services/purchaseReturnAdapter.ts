import type { PurchaseReturn, PurchaseReturnLinePayload, RawPurchaseReturn, UpdatePurchaseReturnPayload } from '../types/purchaseReturn.types'

function num(value: unknown): number {
  const parsed = typeof value === 'string' ? Number(value) : (value as number)
  return Number.isFinite(parsed) ? parsed : 0
}

export function fromPurchaseReturnResponse(raw: RawPurchaseReturn): PurchaseReturn {
  return {
    id: raw.id,
    number: raw.return_number,
    date: raw.return_date,
    vendor_id: raw.vendor_id,
    vendor: raw.vendor ? { id: raw.vendor.id, code: raw.vendor.contact_code ?? raw.vendor.contact_number ?? raw.vendor.code ?? '', name: raw.vendor.name } : undefined,
    notes: raw.notes ?? null,
    status: raw.status,
    total: num(raw.grand_total),
    refundable_amount: num(raw.refundable_amount),
    refunded_amount: num(raw.refunded_amount),
    refunds: raw.refunds ?? [],
    lines: (raw.lines ?? []).map((line) => ({
      id: line.id,
      product_id: line.product_id,
      product: line.product ? { id: line.product.id, code: line.product.product_code, name: line.product.product_name } : null,
      description: line.description,
      quantity: num(line.quantity),
      unit_price: num(line.unit_price),
      subtotal: num(line.line_total ?? line.subtotal),
      discount_amount: num(line.discount_amount),
      tax_amount: num(line.tax_amount),
      vendor_bill_line_id: line.vendor_bill_line_id ?? null,
      goods_receipt_line_id: line.goods_receipt_line_id ?? null,
    })),
    vendor_bill_id: raw.vendor_bill_id ?? null,
    vendor_bill_number: raw.vendor_bill_number ?? raw.vendor_bill?.bill_number ?? null,
    goods_receipt_id: raw.goods_receipt_id ?? null,
    goods_receipt_number: raw.goods_receipt_number ?? raw.goods_receipt?.receipt_number ?? null,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

export function toPurchaseReturnPayload(values: { date: string; notes?: string | null }, lines: PurchaseReturnLinePayload[]): UpdatePurchaseReturnPayload {
  return {
    return_date: values.date,
    notes: values.notes || null,
    lines,
  }
}
