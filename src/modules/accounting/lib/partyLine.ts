import type { ControlAccounts, ControlAccountType, PartyLine } from '../types/controlAccount.types'

export function controlTypeOf(accountId: number | null | undefined, accounts: ControlAccounts | undefined): ControlAccountType | null {
  if (!accountId || !accounts) return null
  if (accounts.payable.includes(accountId)) return 'payable'
  return accounts.receivable.includes(accountId) ? 'receivable' : null
}

/** Utang berkurang di debit, piutang berkurang di kredit. `null` bila baris belum punya sisi. */
export function reducesBalance(type: ControlAccountType, side: 'debit' | 'credit' | null): boolean | null {
  if (side === null) return null
  return type === 'payable' ? side === 'debit' : side === 'credit'
}

export const documentIdOf = (type: ControlAccountType, line: PartyLine) =>
  (type === 'payable' ? line.vendor_bill_id : line.sales_invoice_id) ?? null

export const documentNumberOf = (line: PartyLine) =>
  line.vendor_bill?.bill_number ?? line.sales_invoice?.invoice_number ?? null

/** Ambil isian kontak dari baris API. */
export const partyOf = (line: PartyLine): PartyLine => ({
  contact_id: line.contact_id ?? null, contact: line.contact ?? null,
  vendor_bill_id: line.vendor_bill_id ?? null, vendor_bill: line.vendor_bill ?? null,
  sales_invoice_id: line.sales_invoice_id ?? null, sales_invoice: line.sales_invoice ?? null,
})

/** Isian yang dikirim ke server; faktur hanya dikirim bila barisnya memang mengurangi utang atau piutang. */
export function partyPayload(line: PartyLine, type: ControlAccountType | null, side: 'debit' | 'credit' | null) {
  const reduces = type !== null && reducesBalance(type, side) === true
  return {
    contact_id: line.contact_id ?? null,
    vendor_bill_id: reduces && type === 'payable' ? line.vendor_bill_id ?? null : null,
    sales_invoice_id: reduces && type === 'receivable' ? line.sales_invoice_id ?? null : null,
  }
}
