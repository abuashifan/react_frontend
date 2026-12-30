import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { FLUSH_INPUT_CLASS } from '@/components/shared/form/LineItemsTable'
import { formatTaxRate } from '@/lib/tax'
import { cn, formatCurrency } from '@/lib/utils'
import { WITHHOLDING_LABELS, withholdingRate, withholdingTax } from '../lib/withholding'
import type { WithholdingLine, WithholdingOption, WithholdingOptions } from '../types/withholding.types'
import { amountClass, TaxDialog, TaxField } from './TaxDialog'

interface WithholdingCellProps {
  /** Nama baris atau nomor faktur, untuk pembaca layar. */
  label: string
  line: WithholdingLine
  amount: number
  readOnly?: boolean
  onOpen: () => void
}

/** Sel "PPh Dipotong" di tabel baris: kosong = tidak dipotong. */
export function WithholdingCell({ label, line, amount, readOnly, onOpen }: WithholdingCellProps) {
  const text = line.withholding_code ? formatCurrency(amount) : readOnly ? '-' : 'Tidak dipotong'
  if (readOnly) return <span className="text-[12px] tabular-nums">{text}</span>
  return (
    <button
      type="button"
      aria-label={`PPh dipotong ${label}`}
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cn(FLUSH_INPUT_CLASS, 'h-8 w-full text-right text-[12px] tabular-nums hover:bg-[#f8fbfc]', !line.withholding_code && 'text-[#94a3b8]')}
    >
      {text}
    </button>
  )
}

const schema = z.object({ code: z.string(), amount: z.number().min(0, 'Tidak boleh kurang dari 0.') })
type FormValues = z.infer<typeof schema>

interface TypeSelectProps {
  options: WithholdingOption[]
  hasTaxNumber: boolean
  value: string
  onChange: (code: string) => void
}

function TypeSelect({ options, hasTaxNumber, value, onChange }: TypeSelectProps) {
  return (
    <select id="withholding-code" value={value} onChange={(event) => onChange(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
      <option value="">Tidak dipotong</option>
      {(['pph_23', 'pph_4_2'] as const).map((type) => (
        <optgroup key={type} label={WITHHOLDING_LABELS[type]}>
          {options.filter((option) => option.tax_type === type).map((option) => (
            <option key={option.code} value={option.code}>{option.name} ({formatTaxRate(withholdingRate(option, hasTaxNumber))})</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

function Note({ children }: { children: string }) {
  return <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">{children}</p>
}

function Formula({ option, base, rate }: { option: WithholdingOption; base: number; rate: number }) {
  return (
    <div className="rounded-md border border-[#d9e2e5] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#24323a]">
      <p className="tabular-nums">{formatCurrency(Math.round(base))} x {formatTaxRate(rate)} = <span className="font-semibold">{formatCurrency(withholdingTax(base, rate))}</span></p>
      <p className="text-[12px] text-[#64748b]">{option.source}</p>
    </div>
  )
}

interface MadeWithholdingDialogProps {
  options: WithholdingOptions
  line: WithholdingLine & { amount: number }
  onSave: (value: Pick<WithholdingLine, 'withholding_code' | 'withholding_base'>) => void
  onClose: () => void
}

/** Kita memotong PPh penerima uang di Kas Keluar. */
export function MadeWithholdingDialog({ options, line, onSave, onClose }: MadeWithholdingDialogProps) {
  const { control, handleSubmit, setError, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: line.withholding_code ?? '', amount: line.withholding_base ?? line.amount },
  })
  const [code, base] = useWatch({ control, name: ['code', 'amount'] })
  const contact = options.contact
  const hasTaxNumber = contact?.has_tax_number ?? false
  const option = options.options.find((item) => item.code === code)

  const submit = handleSubmit((values) => {
    if (!values.code) return onSave({ withholding_code: null, withholding_base: null })
    if (!contact) return setError('code', { message: 'Pilih kontak penerima dulu di bagian atas formulir.' })
    if (values.amount <= 0 || values.amount > line.amount) return setError('amount', { message: `Isi antara 1 dan ${formatCurrency(line.amount)}.` })
    onSave({ withholding_code: values.code, withholding_base: values.amount === line.amount ? null : values.amount })
  })

  return (
    <TaxDialog title="Potong PPh" onClose={onClose} onSubmit={(event) => { event.stopPropagation(); void submit(event) }} isSubmitting={false} submitLabel="Pakai">
      <p className="text-[13px] text-[#475569]">Penerima dibayar kurang sebesar PPh ini. Potongannya menjadi utang pajak kita, lalu disetor ke negara atas nama penerima.</p>
      <TaxField id="withholding-code" label="Jenis" error={errors.code?.message}>
        <TypeSelect options={options.options} hasTaxNumber={hasTaxNumber || !contact} value={code} onChange={(value) => setValue('code', value)} />
      </TaxField>
      {option && (
        <>
          <TaxField id="withholding-amount" label="Dasar PPh" hint="Biasanya sama dengan jumlah baris, tanpa PPN. Kecilkan bila di dalamnya ada barang atau upah yang ditagih terpisah dan ada buktinya." error={errors.amount?.message}>
            <Controller control={control} name="amount" render={({ field }) => <AmountInput id="withholding-amount" value={field.value} onChange={field.onChange} decimals={2} className={amountClass} />} />
          </TaxField>
          <Formula option={option} base={base} rate={withholdingRate(option, hasTaxNumber || !contact)} />
          {contact && !hasTaxNumber && option.rate_without_tax_number > option.rate && (
            <Note>{`${contact.name} belum punya NPWP di data kontak, jadi tarifnya ${formatTaxRate(option.rate_without_tax_number)}, bukan ${formatTaxRate(option.rate)}. Bila sebenarnya punya, isi dulu di kontaknya.`}</Note>
          )}
          {contact?.is_individual && option.code === 'pph_23.service' && (
            <Note>Penerimanya orang pribadi. Jasa dari orang pribadi biasanya dipotong PPh 21, bukan PPh 23, dan PPh 21 belum dihitung di sini. Tanyakan ke konsultan pajak bila ragu.</Note>
          )}
          {options.entity_type === 'individual' && option.tax_type === 'pph_23' && (
            <Note>Usaha Anda tercatat sebagai orang pribadi. Kewajiban memotong PPh 23 umumnya ada pada badan usaha. Pastikan dulu ke konsultan pajak atau kantor pajak.</Note>
          )}
        </>
      )}
    </TaxDialog>
  )
}

interface ReceivedWithholdingDialogProps {
  options: WithholdingOptions
  invoiceNumber: string
  /** Nilai faktur tanpa PPN. */
  taxBase?: number
  /** PPh faktur ini yang sudah dipotong di penerimaan lain. */
  alreadyWithheld: number
  /** Sisa tagihan setelah potongan pelunasan. */
  available: number
  line: WithholdingLine
  onSave: (value: { withholding_code: string | null; withholding_amount: number }) => void
  onClose: () => void
}

/** Pelanggan memotong PPh kita: jumlahnya mengikuti bukti potong, hitungan di sini hanya perkiraan. */
export function ReceivedWithholdingDialog({ options, invoiceNumber, taxBase, alreadyWithheld, available, line, onSave, onClose }: ReceivedWithholdingDialogProps) {
  const { control, handleSubmit, setError, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: line.withholding_code ?? '', amount: line.withholding_amount ?? 0 },
  })
  const code = useWatch({ control, name: 'code' })
  const option = options.options.find((item) => item.code === code)
  const rate = option ? withholdingRate(option, options.company_has_tax_number) : 0

  const choose = (value: string) => {
    setValue('code', value)
    const next = options.options.find((item) => item.code === value)
    setValue('amount', next && taxBase !== undefined ? Math.max(0, withholdingTax(taxBase, withholdingRate(next, options.company_has_tax_number)) - alreadyWithheld) : 0)
  }
  const submit = handleSubmit((values) => {
    if (!values.code || values.amount === 0) return onSave({ withholding_code: null, withholding_amount: 0 })
    if (values.amount >= available) return setError('amount', { message: 'Harus kurang dari sisa tagihan, karena masih ada uang yang diterima.' })
    onSave({ withholding_code: values.code, withholding_amount: values.amount })
  })

  return (
    <TaxDialog title={`PPh Dipotong Pelanggan ${invoiceNumber}`} onClose={onClose} onSubmit={(event) => { event.stopPropagation(); void submit(event) }} isSubmitting={false} submitLabel="Pakai">
      <p className="text-[13px] text-[#475569]">Isi bila pelanggan membayar kurang karena memotong PPh. Fakturnya tetap lunas, dan ini bukan diskon.</p>
      <TaxField id="withholding-code" label="Jenis" error={errors.code?.message}>
        <TypeSelect options={options.options} hasTaxNumber={options.company_has_tax_number} value={code} onChange={choose} />
      </TaxField>
      {option && (
        <>
          <TaxField id="withholding-amount" label="PPh yang dipotong" hint="Ikuti angka di bukti potong dari pelanggan bila berbeda dari perkiraan." error={errors.amount?.message}>
            <Controller control={control} name="amount" render={({ field }) => <AmountInput id="withholding-amount" value={field.value} onChange={field.onChange} decimals={2} className={amountClass} />} />
          </TaxField>
          {taxBase !== undefined && <Formula option={option} base={taxBase} rate={rate} />}
          {alreadyWithheld > 0 && <p className="text-[12px] text-[#64748b]">{formatCurrency(alreadyWithheld)} dari faktur ini sudah dipotong di penerimaan sebelumnya.</p>}
          <p className="text-[12px] text-[#64748b]">
            {option.tax_type === 'pph_23'
              ? 'Dicatat sebagai pajak dibayar di muka, yang nanti mengurangi PPh tahunan. Minta bukti potongnya ke pelanggan.'
              : 'Pajak ini final, jadi dicatat sebagai beban pajak dan tidak dihitung lagi di akhir tahun. Minta bukti potongnya ke pelanggan.'}
          </p>
          {options.income_tax_scheme === 'final' && option.tax_type === 'pph_23' && (
            <Note>Perusahaan ini memakai PPh final UMKM. Pelanggan seharusnya memotong 0,5%, bukan PPh 23, bila Anda memberi salinan Surat Keterangan dari kantor pajak (PMK 164/2023 Pasal 8).</Note>
          )}
        </>
      )}
    </TaxDialog>
  )
}
