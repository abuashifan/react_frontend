// Adapter bersama dokumen penjualan (penawaran, SO, proforma, invoice).
// Backend memakai nama kolom DB untuk baris (`discount_type` + `discount_value`,
// `tax_rate`, `line_total`, produk `product_name`/`product_code`) dan header
// (`subtotal_after_discount`, `tax_total`, desimal sebagai teks). UI memakai
// model canonical (`discount_percent`, `tax_percent`, `subtotal`, `product.name`).
// Tanpa pemetaan ini diskon/pajak yang diisi di form diabaikan backend, produk
// tampil "#id", dan total tampil "-". Polanya sama dengan vendorBillAdapter.
import type { IncludedTax } from '@/types/tax.types'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'

type RawRecord = Record<string, unknown>

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function num(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : (value as number)
  return Number.isFinite(n) ? n : 0
}

function firstDefined(...values: unknown[]): unknown {
  return values.find((value) => value !== undefined && value !== null)
}

function fromProduct(raw: unknown) {
  if (!isRecord(raw)) return raw ?? null
  return {
    ...raw,
    id: raw.id,
    code: firstDefined(raw.code, raw.product_code) ?? '',
    name: firstDefined(raw.name, raw.product_name) ?? '',
  }
}

function fromContact(raw: unknown) {
  if (!isRecord(raw)) return raw
  return { ...raw, code: firstDefined(raw.code, raw.contact_code) ?? '' }
}

function fromLine(raw: unknown, isTaxIncluded: boolean): unknown {
  if (!isRecord(raw)) return raw
  // Diskon nominal tidak punya padanan persen di form; hanya `percent` yang dipetakan.
  const discountPercent = raw.discount_percent !== undefined
    ? num(raw.discount_percent)
    : raw.discount_type === 'percent' ? num(raw.discount_value) : 0
  const hasMarginTax = raw.tax_reference_price !== undefined && raw.tax_reference_price !== null
  let includedTax: IncludedTax | null = null
  if (hasMarginTax) includedTax = { amount: num(raw.tax_amount), base: num(raw.tax_base_amount) }
  else if (isTaxIncluded && num(raw.tax_amount) > 0) includedTax = { amount: num(raw.tax_amount), base: num(raw.subtotal_after_discount) }
  return {
    ...raw,
    product: fromProduct(raw.product),
    discount_percent: discountPercent,
    // PPN selisih harga sudah ada di dalam harga, jadi tidak ditampilkan sebagai persen tambahan.
    tax_percent: hasMarginTax ? 0 : num(firstDefined(raw.tax_percent, raw.tax_rate)),
    included_tax: includedTax,
    subtotal: num(firstDefined(raw.line_total, raw.subtotal_after_discount, raw.subtotal)),
    tax_amount: num(raw.tax_amount),
  }
}

/** Satu dokumen penjualan mentah → model canonical UI. PPN yang ada di dalam harga dihitung sebagai bagian subtotal. */
export function fromSalesDocument<T>(raw: T): T {
  if (!isRecord(raw)) return raw
  const isTaxIncluded = Boolean(raw.tax_included)
  const rawLines: unknown[] | null = Array.isArray(raw.lines) ? raw.lines : null
  let includedTax = rawLines?.reduce((sum: number, line) => sum + (isRecord(line) && line.tax_reference_price != null ? num(line.tax_amount) : 0), 0) ?? 0
  if (isTaxIncluded) includedTax = num(raw.tax_total)
  // Diskon tersimpan tanpa PPN; bila harganya sudah termasuk PPN, yang ditampilkan potongan dari harga itu.
  const discount = isTaxIncluded && rawLines
    ? rawLines.reduce((sum: number, line) => sum + (isRecord(line) ? num(line.quantity) * num(line.unit_price) : 0), 0) - num(raw.grand_total)
    : num(raw.header_discount_amount) + num(raw.line_discount_total)
  return {
    ...raw,
    customer: fromContact(raw.customer),
    expiry_date: firstDefined(raw.expiry_date, raw.valid_until) ?? null,
    subtotal: num(firstDefined(raw.subtotal_after_discount, raw.subtotal)) + includedTax,
    discount_amount: Math.round(discount * 100) / 100,
    tax_amount: num(firstDefined(raw.tax_total, raw.tax_amount)) - includedTax,
    included_tax_amount: includedTax,
    grand_total: num(raw.grand_total),
    paid_amount: num(raw.paid_amount),
    returned_amount: num(raw.returned_amount),
    balance_due: num(raw.balance_due),
    lines: Array.isArray(raw.lines) ? raw.lines.map((line) => fromLine(line, isTaxIncluded)) : raw.lines,
  } as T
}

export function mapSalesResponse<T>(res: ApiResponse<T>): ApiResponse<T> {
  return { ...res, data: fromSalesDocument(res.data) }
}

export function mapSalesPage<T>(res: PaginatedResponse<T>): PaginatedResponse<T> {
  return { ...res, data: res.data.map((row) => fromSalesDocument(row)) }
}

/** Baris form → kontrak backend: persen diskon/pajak → `discount_type`/`discount_value`/`tax_rate`. */
function toLinePayload(line: unknown): unknown {
  if (!isRecord(line)) return line
  const { discount_percent, tax_percent, ...rest } = line
  return {
    ...rest,
    ...(discount_percent !== undefined ? { discount_type: 'percent', discount_value: num(discount_percent) } : {}),
    ...(tax_percent !== undefined ? { tax_rate: num(tax_percent) } : {}),
  }
}

/**
 * Payload form → backend. Selain baris, header memakai nama kolom DB: `date`
 * -> `dateField` (mis. `quotation_date`) dan `expiry_date` -> `valid_until`.
 */
export function toSalesPayload<T extends { lines?: unknown; date?: string; expiry_date?: string | null }>(
  payload: T,
  dateField?: string,
): T {
  const { date, expiry_date: expiry, ...rest } = payload
  const header: Record<string, unknown> = { ...rest }
  if (date !== undefined) header[dateField ?? 'date'] = date
  if (expiry !== undefined) header.valid_until = expiry
  if (Array.isArray(rest.lines)) header.lines = rest.lines.map(toLinePayload)
  return header as T
}
