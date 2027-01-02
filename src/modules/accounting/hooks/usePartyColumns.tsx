import type { LineItemColumn } from '@/components/shared/form/LineItemsTable'
import { PartyCell, PartyDocumentCell } from '../components/PartyLineCells'
import { controlTypeOf } from '../lib/partyLine'
import { useControlAccounts } from './useControlAccounts'
import type { OpenControlDocument, PartyLine } from '../types/controlAccount.types'

type Line = PartyLine & { account_id: number | null }

interface PartyColumnOptions<T extends Line> {
  lines: T[]
  sideOf: (line: T) => 'debit' | 'credit' | null
  /** Jumlah yang diisi otomatis saat faktur dipilih dan jumlahnya masih kosong. */
  onPickDocument: (index: number, patch: PartyLine, balanceDue: number) => void
  onPickContact: (index: number, patch: PartyLine) => void
  headerContactId?: number | null
  /** Jurnal Umum selalu menampilkan kolom Kontak; dokumen kas hanya bila ada akun utang/piutang usaha. */
  alwaysShowContact?: boolean
}

const EMPTY_DOCUMENT: PartyLine = { vendor_bill_id: null, vendor_bill: null, sales_invoice_id: null, sales_invoice: null }

/** Kolom Kontak dan Faktur di tabel baris Jurnal Umum dan dokumen kas. */
export function usePartyColumns<T extends Line>({ lines, sideOf, onPickDocument, onPickContact, headerContactId = null, alwaysShowContact = false }: PartyColumnOptions<T>) {
  const accounts = useControlAccounts()
  const typeOf = (line: T) => controlTypeOf(line.account_id, accounts)
  const hasControl = lines.some((line) => typeOf(line) !== null)
  const showContact = alwaysShowContact || hasControl || lines.some((line) => line.contact_id)

  const columns: LineItemColumn<T>[] = [
    ...(showContact ? [{
      id: 'contact_id', header: 'Kontak', width: 190,
      render: ({ item, index, isReadOnly }: { item: T; index: number; isReadOnly?: boolean }) => (
        <PartyCell
          line={item}
          type={typeOf(item)}
          hasHeaderContact={!!headerContactId}
          readOnly={isReadOnly}
          onChange={(contactId) => onPickContact(index, { contact_id: contactId, contact: null, ...EMPTY_DOCUMENT })}
        />
      ),
    }] : []),
    ...(hasControl ? [{
      id: 'vendor_bill_id', header: 'Faktur', width: 190,
      render: ({ item, index, isReadOnly }: { item: T; index: number; isReadOnly?: boolean }) => {
        const type = typeOf(item)
        return (
          <PartyDocumentCell
            line={item}
            type={type}
            side={sideOf(item)}
            accountId={item.account_id}
            contactId={item.contact_id ?? headerContactId}
            readOnly={isReadOnly}
            onSelect={(document: OpenControlDocument | null) => onPickDocument(index, {
              ...EMPTY_DOCUMENT,
              ...(document && type === 'payable' ? { vendor_bill_id: document.id, vendor_bill: { id: document.id, bill_number: document.number } } : {}),
              ...(document && type === 'receivable' ? { sales_invoice_id: document.id, sales_invoice: { id: document.id, invoice_number: document.number } } : {}),
            }, document?.balance_due ?? 0)}
          />
        )
      },
    }] : []),
  ]

  return { columns, typeOf }
}
