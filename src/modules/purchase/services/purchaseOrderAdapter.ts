import type {
  CreatePurchaseOrderPayload,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderLinePayload,
  RawPurchaseOrder,
  RawPurchaseOrderLine,
} from '../types/purchaseOrder.types'
import { purchaseIncludedTax, purchaseTaxAmounts } from './purchaseTaxAmounts'

function num(value: unknown): number {
  const parsed = typeof value === 'string' ? Number(value) : (value as number)
  return Number.isFinite(parsed) ? parsed : 0
}

function fromLine(line: RawPurchaseOrderLine, isTaxIncluded: boolean | undefined): PurchaseOrderLine {
  return {
    id: line.id,
    product_id: line.product_id ?? null,
    product: line.product ? { id: line.product.id, code: line.product.product_code, name: line.product.product_name, tax_id: line.product.tax_id } : null,
    description: line.description ?? '',
    quantity: num(line.quantity),
    unit_price: num(line.unit_price),
    // Diskon nominal tidak punya padanan persen di form; hanya `percent` yang dipetakan.
    discount_percent: line.discount_type === 'percent' ? num(line.discount_value) : 0,
    tax_percent: num(line.tax_rate),
    included_tax: purchaseIncludedTax(line, isTaxIncluded),
    tax_id: line.tax_id ?? null,
    subtotal: num(line.line_total),
    received_quantity: num(line.received_quantity),
    billed_quantity: num(line.billed_quantity),
    returned_quantity: num(line.returned_quantity),
  }
}

export function fromPurchaseOrderResponse(raw: RawPurchaseOrder): PurchaseOrder {
  return {
    id: raw.id,
    number: raw.order_number,
    date: raw.order_date,
    vendor_id: raw.vendor_id,
    vendor: raw.vendor ? { id: raw.vendor.id, code: raw.vendor.contact_code, name: raw.vendor.name } : undefined,
    payment_term_id: raw.payment_term_id ?? null,
    payment_term: raw.payment_term ? { id: raw.payment_term.id, name: raw.payment_term.name, days: raw.payment_term.days } : null,
    expected_delivery_date: raw.expected_date ?? null,
    notes: raw.notes ?? null,
    is_taxable: raw.is_taxable ?? false,
    tax_included: raw.tax_included ?? false,
    status: raw.status,
    is_editable: raw.is_editable,
    can_receive: raw.can_receive,
    can_bill_directly: raw.can_bill_directly,
    ...purchaseTaxAmounts(raw),
    grand_total: num(raw.grand_total),
    lines: (raw.lines ?? []).map((line) => fromLine(line, raw.tax_included)),
    purchase_request_id: raw.purchase_request_id ?? null,
    purchase_request_number: raw.purchase_request?.request_number ?? null,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

interface PurchaseOrderLineInput {
  id?: number
  product_id: number | null
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_percent: number
  tax_id: number | null
}

function toLinePayload(line: PurchaseOrderLineInput): PurchaseOrderLinePayload {
  return {
    id: line.id,
    product_id: line.product_id,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unit_price,
    discount_type: 'percent',
    discount_value: line.discount_percent,
    tax_rate: line.tax_percent,
    tax_id: line.tax_id,
  }
}

export function toPurchaseOrderPayload(
  values: { vendor_id: number; date: string; payment_term_id?: number | null; expected_delivery_date?: string | null; notes?: string | null; is_taxable: boolean; tax_included: boolean },
  lines: PurchaseOrderLineInput[],
): CreatePurchaseOrderPayload {
  return {
    vendor_id: values.vendor_id,
    order_date: values.date,
    payment_term_id: values.payment_term_id ?? null,
    expected_date: values.expected_delivery_date || null,
    notes: values.notes || null,
    is_taxable: values.is_taxable,
    tax_included: values.tax_included,
    lines: lines.map(toLinePayload),
  }
}