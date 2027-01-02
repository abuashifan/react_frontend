import { useQuery } from '@tanstack/react-query'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { formatCurrency, formatDate } from '@/lib/utils'
import { controlAccountApi } from '../services/controlAccountApi'
import { documentIdOf, documentNumberOf, reducesBalance } from '../lib/partyLine'
import type { ControlAccountType, OpenControlDocument, PartyLine } from '../types/controlAccount.types'

const NOTE = 'block truncate px-2 py-1 text-[12px] text-[#94a3b8]'

interface PartyCellProps {
  line: PartyLine
  type: ControlAccountType | null
  /** Kontak di kepala dokumen, dipakai bila baris ini kosong. */
  hasHeaderContact?: boolean
  readOnly?: boolean
  onChange: (contactId: number | null) => void
}

/** Pemasok atau pelanggan satu baris. Wajib untuk akun utang/piutang usaha, boleh kosong untuk akun lain. */
export function PartyCell({ line, type, hasHeaderContact = false, readOnly, onChange }: PartyCellProps) {
  const party = type === 'payable' ? 'pemasok' : type === 'receivable' ? 'pelanggan' : 'kontak'
  if (readOnly && !line.contact_id) return <span className={NOTE}>-</span>
  return (
    <SearchableSelect
      cacheKey="contact"
      flush
      size="sm"
      value={line.contact_id ?? null}
      onChange={(value) => onChange(value)}
      onSearch={(query) => kontakApi.search(query, type === 'payable' ? 'supplier' : type === 'receivable' ? 'customer' : undefined)}
      placeholder={type && !hasHeaderContact ? `Pilih ${party}` : type ? 'Ikut Kontak di atas' : 'Boleh kosong'}
      triggerAriaLabel={type ? `Pilih ${party} baris` : 'Kontak baris'}
      disabled={readOnly}
      selectedOptions={line.contact ? [{ value: line.contact.id, label: line.contact.name }] : []}
    />
  )
}

interface PartyDocumentCellProps {
  line: PartyLine
  type: ControlAccountType | null
  side: 'debit' | 'credit' | null
  accountId: number | null
  contactId: number | null
  readOnly?: boolean
  onSelect: (document: OpenControlDocument | null) => void
}

/** Tagihan atau faktur yang dikurangi. Baris yang menambah utang/piutang tidak perlu memilih. */
export function PartyDocumentCell({ line, type, side, accountId, contactId, readOnly, onSelect }: PartyDocumentCellProps) {
  const reduces = type ? reducesBalance(type, side) : false
  const active = reduces === true && !!contactId && !readOnly
  const { data } = useQuery({
    queryKey: ['accounting', 'control-accounts', 'open-documents', type, contactId, accountId],
    queryFn: () => controlAccountApi.openDocuments({ type: type!, contact_id: contactId!, account_id: accountId ?? undefined }),
    enabled: active,
    staleTime: 0,
  })

  if (!type) return null
  if (readOnly) return <span className={NOTE}>{documentNumberOf(line) ?? '-'}</span>
  if (reduces === null) return <span className={NOTE}>Isi jumlah dulu</span>
  if (!reduces) return <span className={NOTE} title="Muncul di daftar yang bisa dibayar">{type === 'payable' ? 'Utang baru' : 'Piutang baru'}</span>
  if (!contactId) return <span className={NOTE}>Pilih {type === 'payable' ? 'pemasok' : 'pelanggan'} dulu</span>

  const documents = data?.data ?? []
  const selected = documentIdOf(type, line)
  const number = documentNumberOf(line)
  return (
    <SearchableSelect
      flush
      size="sm"
      value={selected}
      onChange={(value) => onSelect(documents.find((document) => document.id === value) ?? null)}
      onSearch={async (query) => documents
        .filter((document) => document.number.toLowerCase().includes(query.toLowerCase()))
        .map((document) => ({
          value: document.id, label: document.number,
          sublabel: `Sisa ${formatCurrency(document.balance_due)}${document.date ? ` · ${formatDate(document.date)}` : ''}`,
        }))}
      placeholder="Pilih faktur"
      triggerAriaLabel="Pilih faktur baris"
      selectedOptions={selected && number ? [{ value: selected, label: number }] : []}
    />
  )
}
