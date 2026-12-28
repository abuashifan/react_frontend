/**
 * Kunci formulir: yang membuka dokumen lebih dulu bisa mengedit, pengguna lain
 * hanya membaca. Server yang memutuskan (`DocumentEditLockService` di backend);
 * berkas ini hanya mengingat token yang dipegang browser ini, supaya bisa
 * disertakan pada setiap perubahan dan dilepas saat tab formulirnya ditutup.
 */

export interface EditLockTarget {
  /** Alamat API dokumen, mis. `purchase/bills`. */
  resource: string
  id: number
  /** Rute halaman, mis. `/purchase/bills/12`. */
  path: string
}

export interface EditLockRecord {
  held: boolean
  token: string | null
  /** `updated_at` dokumen di server saat kunci terakhir diperiksa. */
  version: string | null
  holder: { name: string; is_self: boolean } | null
  /** Naik setiap kali isi formulir harus dimuat ulang dari server. */
  epoch: number
}

/** Rute halaman → alamat API, hanya untuk yang berbeda. */
const ROUTE_TO_RESOURCE: Record<string, string> = {
  'accounting/journals': 'journals',
  'inventory/movements': 'inventory/stock-movements',
  'inventory/adjustments': 'inventory/stock-adjustments',
  'inventory/opnames': 'inventory/stock-opnames',
  'budget/submissions': 'budget-submissions',
  'master-data/coa': 'master-data/chart-of-accounts',
}

/** Sama dengan `DocumentEditLockService::RESOURCES` di backend. */
const RESOURCES = new Set([
  'journals',
  'sales/quotations',
  'sales/orders',
  'sales/delivery-orders',
  'sales/proformas',
  'sales/invoices',
  'sales/customer-deposits',
  'sales/receipts',
  'sales/returns',
  'purchase/requests',
  'purchase/orders',
  'purchase/goods-receipts',
  'purchase/bills',
  'purchase/vendor-deposits',
  'purchase/payments',
  'purchase/returns',
  'cash-bank/cash-receipts',
  'cash-bank/cash-payments',
  'cash-bank/bank-transfers',
  'cash-bank/bank-reconciliations',
  'inventory/stock-movements',
  'inventory/stock-adjustments',
  'inventory/stock-opnames',
  'fixed-assets',
  'budget-submissions',
  'master-data/chart-of-accounts',
  'master-data/contacts',
  'master-data/products',
  'master-data/projects',
])

const records = new Map<string, EditLockRecord>()
const openKeys = new Set<string>()

export function editLockKey(target: Pick<EditLockTarget, 'resource' | 'id'>): string {
  return `${target.resource}/${target.id}`
}

/** Dokumen di balik sebuah rute formulir; `null` untuk daftar, form baru, dan halaman lain. */
export function editLockTarget(path: string): EditLockTarget | null {
  const match = /^\/(.+)\/(\d+)\/?(?:\?.*)?$/.exec(path)
  if (!match) return null
  const resource = ROUTE_TO_RESOURCE[match[1]] ?? match[1]
  return RESOURCES.has(resource) ? { resource, id: Number(match[2]), path } : null
}

/** Token untuk disertakan pada permintaan yang mengubah dokumen, mis. `/purchase/bills/12/post`. */
export function editLockTokenForUrl(url: string | undefined): string | null {
  const match = /^\/?(.+?)\/(\d+)(?:[/?]|$)/.exec(url ?? '')
  return match ? (records.get(`${match[1]}/${match[2]}`)?.token ?? null) : null
}

export function getEditLockRecord(key: string): EditLockRecord | undefined {
  return records.get(key)
}

export function setEditLockRecord(key: string, record: EditLockRecord): void {
  records.set(key, record)
}

export function markEditLockOpen(key: string): void {
  openKeys.add(key)
}

export function isEditLockOpen(key: string): boolean {
  return openKeys.has(key)
}

/** Lupakan kunci dan kembalikan tokennya untuk dilepas di server. */
export function forgetEditLock(key: string): string | null {
  const token = records.get(key)?.token ?? null
  records.delete(key)
  openKeys.delete(key)
  return token
}

export function heldEditLocks(): { key: string; token: string }[] {
  return [...records.entries()].flatMap(([key, record]) => (record.token ? [{ key, token: record.token }] : []))
}

export function forgetAllEditLocks(): void {
  records.clear()
  openKeys.clear()
}
