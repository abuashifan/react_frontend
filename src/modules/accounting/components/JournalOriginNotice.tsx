import { FormLayout } from '@/components/shared/layout/FormLayout'
import { Button } from '@/components/ui/button'
import { useRecordTab } from '@/hooks/useRecordTab'
import type { JournalOrigin } from '../types/controlAccount.types'

const SOURCES: Record<string, { label: string; path: string }> = {
  manual_journal: { label: 'Jurnal Umum', path: '/accounting/journals' },
  cash_payment: { label: 'Pembayaran Lainnya', path: '/cash-bank/cash-payments' },
  cash_receipt: { label: 'Penerimaan Lainnya', path: '/cash-bank/cash-receipts' },
}

/** Pengganti formulir faktur untuk utang atau piutang yang dicatat lewat jurnal atau dokumen kas. */
export function JournalOriginNotice({ kind, number, origin }: { kind: 'Utang' | 'Piutang'; number: string; origin: JournalOrigin }) {
  const { openRecordTab } = useRecordTab()
  const source = SOURCES[origin.source_type ?? ''] ?? SOURCES.manual_journal
  return (
    <FormLayout title={`${kind} dari Jurnal`} documentNumber={number} breadcrumb={[{ label: kind }, { label: number }]}>
      <div className="space-y-3 rounded-lg border border-[#d9e2e5] bg-white p-4 text-[13px] text-[#334155]">
        <p>{kind} ini dicatat lewat {source.label} {origin.source_number}, bukan lewat faktur. Ubah atau batalkan dari sana.</p>
        <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => openRecordTab({ label: origin.source_number ?? source.label, path: `${source.path}/${origin.source_id}` })}>
          Buka {source.label}
        </Button>
      </div>
    </FormLayout>
  )
}
