import type { FormEvent } from 'react'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { downloadText } from '@/lib/downloadText'
import { formatTaxRate } from '@/lib/tax'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useCoretaxMonth, useSaveTaxObject } from '../hooks/useWithholding'
import { formatPeriod } from '../lib/taxFormat'
import { WITHHOLDING_LABELS } from '../lib/withholding'
import type { CoretaxMonth, CoretaxSlip, TaxObject } from '../types/withholding.types'
import { TaxDialog } from './TaxDialog'

interface CoretaxExportDialogProps {
  period: string
  onClose: () => void
}

/** Memeriksa bukti potong sebulan, memilih kode objek pajaknya, lalu mengunduh XML untuk Coretax. */
export function CoretaxExportDialog({ period, onClose }: CoretaxExportDialogProps) {
  const { toast } = useToast()
  const { data, isLoading, isError } = useCoretaxMonth(period)
  const month = data?.data

  const download = (event: FormEvent) => {
    event.preventDefault()
    if (!month?.file) return
    downloadText(month.file.content, month.file.name, 'application/xml')
    toast.success(`${month.file.name} diunduh, berisi ${month.file.count} bukti potong.`)
  }

  return (
    <TaxDialog title={`Berkas Coretax ${formatPeriod(period)}`} onClose={onClose} onSubmit={download} isSubmitting={false} submitLabel="Unduh XML" cancelLabel="Tutup" submitDisabled={!month?.file} wide>
      {isLoading && <p className="text-[13px] text-[#64748b]">Memuat...</p>}
      {isError && <p className="text-[13px] text-red-500">Gagal memuat bukti potong. Tutup lalu buka lagi.</p>}
      {month && <MonthContent month={month} />}
    </TaxDialog>
  )
}

function MonthContent({ month }: { month: CoretaxMonth }) {
  const incomplete = month.slips.filter((slip) => slip.issues.length > 0).length
  return (
    <>
      <p className="text-[13px] text-[#475569]">
        Berkas ini diimpor di Coretax supaya bukti potongnya tidak diketik satu per satu. Periksa lagi isinya di Coretax sebelum diterbitkan, lalu salin nomor bukti yang keluar ke daftar Bukti Potong.
      </p>
      {month.company_issues.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          <p className="font-semibold">Berkas belum bisa dibuat</p>
          <ul className="mt-1 list-inside list-disc">{month.company_issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
        </div>
      )}
      {month.slips.length === 0
        ? <p className="text-[13px] text-[#64748b]">Semua bukti potong bulan ini sudah bernomor.</p>
        : (
          <p className="text-[13px] font-medium tabular-nums text-[#24323a]">
            {month.slips.length - incomplete} bukti siap{incomplete > 0 && `, ${incomplete} belum lengkap dan tidak ikut ke berkas`}
            {month.numbered_count > 0 && `. ${month.numbered_count} yang sudah bernomor dilewati`}.
          </p>
        )}
      <ul className="divide-y divide-[#e2e8f0] border-t border-[#e2e8f0]">
        {month.slips.map((slip) => <SlipItem key={slip.id} slip={slip} objects={month.objects} />)}
      </ul>
    </>
  )
}

function SlipItem({ slip, objects }: { slip: CoretaxSlip; objects: TaxObject[] }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const save = useSaveTaxObject()
  const choices = objects.filter((object) => object.tax_type === slip.tax_type && object.rate === slip.object_rate)
  const options = choices.map((object, index) => ({ value: index, label: `${object.code} ${object.name}` }))
  const selected = choices.findIndex((object) => object.code === slip.object_code)
  const chosen = objects.find((object) => object.code === slip.object_code)

  const change = async (index: number | null) => {
    const code = index === null ? undefined : choices[index]?.code
    if (!code || (code === slip.object_code && !slip.object_is_suggested)) return
    try {
      await save.mutateAsync({ id: slip.id, code })
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan kode objek pajak.'))
    }
  }

  return (
    <li className="grid grid-cols-1 gap-2 py-3 text-[13px] text-[#24323a]">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="font-medium">{slip.contact_name}</p>
          <p className="text-[12px] tabular-nums text-[#64748b]">{slip.source_number}, {formatDate(slip.withheld_on)}{slip.description && `, ${slip.description}`}</p>
        </div>
        <div className="text-right tabular-nums">
          <p>{formatCurrency(slip.tax_amount)}</p>
          <p className="text-[12px] text-[#64748b]">{WITHHOLDING_LABELS[slip.tax_type]} {formatTaxRate(slip.rate)} dari {formatCurrency(slip.base_amount)}</p>
        </div>
      </div>
      {can('tax.withholding.edit') ? (
        <div>
          <SearchableSelect
            value={selected >= 0 ? selected : null}
            onChange={(index) => void change(index)}
            onSearch={async (query) => options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()))}
            selectedOptions={options}
            placeholder="Pilih kode objek pajak"
            triggerAriaLabel={`Kode objek pajak ${slip.source_number}`}
            disabled={save.isPending}
            size="sm"
          />
          {slip.object_is_suggested && <p className="mt-1 text-[12px] text-[#64748b]">Usulan Finlite. Ganti bila tidak sesuai dengan transaksinya.</p>}
        </div>
      ) : <p className="text-[12px] text-[#64748b]">{chosen ? `${chosen.code} ${chosen.name}` : 'Kode objek pajak belum dipilih'}</p>}
      {slip.issues.map((issue) => <p key={issue} className="text-[12px] text-amber-700">{issue}</p>)}
    </li>
  )
}
