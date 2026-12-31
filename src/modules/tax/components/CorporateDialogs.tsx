import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass } from '@/lib/utils'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { useSaveCorporateEntry, useSaveCorporateSettings, useSaveFiscalLosses } from '../hooks/useCorporateTax'
import { CREDIT_LABELS } from '../lib/corporateTax'
import { formatPeriod } from '../lib/taxFormat'
import {
  corporateEntrySchema, corporateSettingsSchema, fiscalLossesSchema, installmentSettingsSchema,
  type CorporateEntryFormValues, type CorporateSettingsFormValues, type FiscalLossesFormValues, type InstallmentSettingsFormValues,
} from '../schemas/corporateTaxSchema'
import type { CorporateYear, FiscalCorrection, TaxCredit } from '../types/corporateTax.types'
import { amountClass, selectClass, TaxDialog, TaxField } from './TaxDialog'

interface YearDialogProps {
  data: CorporateYear
  onClose: () => void
}

/** Angka setahun yang tidak bisa dibaca dari pembukuan. */
export function CorporateSettingsDialog({ data, onClose }: YearDialogProps) {
  const { toast } = useToast()
  const save = useSaveCorporateSettings(data.year)
  const { settings } = data
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<CorporateSettingsFormValues>({
    resolver: zodResolver(corporateSettingsSchema),
    defaultValues: {
      outside_revenue: settings.outside_revenue,
      outside_result: settings.outside_net_income < 0 ? 'loss' : 'profit',
      outside_net_income: Math.abs(settings.outside_net_income),
      irregular_income: settings.irregular_income,
      active_months: settings.active_months,
      note: settings.note ?? '',
    },
  })

  const submit = handleSubmit(async ({ outside_result, ...values }) => {
    try {
      await save.mutateAsync({ ...settings, ...values, outside_net_income: outside_result === 'loss' ? -values.outside_net_income : values.outside_net_income, note: values.note.trim() || null })
      toast.success('Isian tambahan disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan isian tambahan.'))
    }
  })
  const amountField = (name: 'outside_revenue' | 'outside_net_income' | 'irregular_income') => (
    <Controller control={control} name={name} render={({ field }) => (
      <AmountInput id={`corporate-${name}`} value={field.value} onChange={field.onChange} decimals={2} blankOnZero={false} className={amountClass} />
    )} />
  )

  return (
    <TaxDialog title={`Isian Tambahan PPh Badan ${data.year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <TaxField id="corporate-outside_revenue" label="Pendapatan di luar Finlite" hint={`Pendapatan tahun ${data.year} yang tidak dicatat di sini, misalnya sebelum memakai Finlite. Dipakai untuk menentukan potongan tarif.`} error={errors.outside_revenue?.message}>
        {amountField('outside_revenue')}
      </TaxField>
      <div className="grid gap-4 sm:grid-cols-[130px_1fr]">
        <TaxField id="corporate-outside-result" label="Hasilnya">
          <select id="corporate-outside-result" {...register('outside_result')} className={selectClass}>
            <option value="profit">Laba</option>
            <option value="loss">Rugi</option>
          </select>
        </TaxField>
        <TaxField id="corporate-outside_net_income" label="Laba atau rugi di luar Finlite" hint="Pendapatan di atas dikurangi biayanya." error={errors.outside_net_income?.message}>
          {amountField('outside_net_income')}
        </TaxField>
      </div>
      <TaxField id="corporate-irregular_income" label="Penghasilan tidak teratur" hint="Bagian laba yang tidak rutin, misalnya untung menjual aset. Tetap kena pajak, tetapi tidak ikut menghitung angsuran PPh 25 tahun depan (UU PPh Pasal 25 ayat 6)." error={errors.irregular_income?.message}>
        {amountField('irregular_income')}
      </TaxField>
      <TaxField id="corporate-months" label={`Jumlah bulan usaha berjalan di ${data.year}`} hint="Isi kurang dari 12 hanya bila usahanya baru mulai di tengah tahun." error={errors.active_months?.message}>
        <Input id="corporate-months" type="number" min={1} max={12} {...register('active_months', { valueAsNumber: true })} className={cn('h-9 w-24 text-right text-[13px] tabular-nums', fieldErrorClass(errors.active_months))} />
      </TaxField>
      <TaxField id="corporate-note" label="Catatan" error={errors.note?.message}>
        <Textarea id="corporate-note" {...register('note')} rows={2} className="resize-none text-[13px]" placeholder="Ikut tampil di kertas kerja Excel" />
      </TaxField>
    </TaxDialog>
  )
}

/** Besar angsuran PPh 25 per bulan: dari hitungan Finlite, atau diisi dari SPT. */
export function InstallmentSettingsDialog({ data, onClose }: YearDialogProps) {
  const { toast } = useToast()
  const save = useSaveCorporateSettings(data.year)
  const { settings, installments } = data
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<InstallmentSettingsFormValues>({
    resolver: zodResolver(installmentSettingsSchema),
    defaultValues: {
      before_source: settings.installment_before === null ? 'auto' : 'manual',
      installment_before: settings.installment_before ?? installments.before ?? 0,
      amount_source: settings.installment_amount === null ? 'auto' : 'manual',
      installment_amount: settings.installment_amount ?? installments.after ?? 0,
    },
  })
  const [beforeSource, amountSource] = useWatch({ control, name: ['before_source', 'amount_source'] })
  const switchMonth = formatPeriod(`${data.year}-${String(installments.from_month).padStart(2, '0')}`)

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        ...settings,
        installment_before: values.before_source === 'manual' ? values.installment_before : null,
        installment_amount: values.amount_source === 'manual' ? values.installment_amount : null,
      })
      toast.success('Angsuran PPh 25 disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan angsuran.'))
    }
  })
  const amountField = (name: 'installment_before' | 'installment_amount', label: string) => (
    <TaxField id={`corporate-${name}`} label={label} error={errors[name]?.message}>
      <Controller control={control} name={name} render={({ field }) => (
        <AmountInput id={`corporate-${name}`} value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
      )} />
    </TaxField>
  )

  return (
    <TaxDialog title={`Angsuran PPh 25 Tahun ${data.year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <p className="text-[13px] text-[#475569]">
        Isi sendiri bila angkanya di SPT berbeda, atau bila tahun {data.year - 1} tidak dihitung di Finlite. Bila tahun {data.year - 1} masih memakai PPh final UMKM, angsuran tahun pertama tarif umum nol (PMK 164/2023 Pasal 16).
      </p>
      {installments.from_month > 1 && (
        <>
          <TaxField id="corporate-before-source" label={`Sebelum ${switchMonth}`} hint={`Sebelum SPT Tahunan ${data.year - 1} dilaporkan, angsurannya sama dengan Desember ${data.year - 1}.`}>
            <select id="corporate-before-source" {...register('before_source')} className={selectClass}>
              <option value="auto">Sama dengan Desember {data.year - 1}, dari Finlite</option>
              <option value="manual">Isi sendiri</option>
            </select>
          </TaxField>
          {beforeSource === 'manual' && amountField('installment_before', 'Angsuran per bulan')}
        </>
      )}
      <TaxField id="corporate-amount-source" label={`Mulai ${switchMonth}`} hint={`Dihitung dari pajak tahun ${data.year - 1}.`}>
        <select id="corporate-amount-source" {...register('amount_source')} className={selectClass}>
          <option value="auto">Dari hitungan PPh Badan {data.year - 1} yang diposting</option>
          <option value="manual">Isi sendiri dari SPT</option>
        </select>
      </TaxField>
      {amountSource === 'manual' && amountField('installment_amount', 'Angsuran baru per bulan')}
    </TaxDialog>
  )
}

/** Rugi fiskal lima tahun terakhir yang tidak dihitung di Finlite. */
export function FiscalLossesDialog({ data, onClose }: YearDialogProps) {
  const { toast } = useToast()
  const save = useSaveFiscalLosses(data.year)
  const posted = data.losses.filter((loss) => loss.origin === 'posted').map((loss) => loss.year)
  const years = Array.from({ length: 5 }, (_, index) => data.year - 5 + index).filter((year) => !posted.includes(year))
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FiscalLossesFormValues>({
    resolver: zodResolver(fiscalLossesSchema),
    defaultValues: {
      losses: years.map((year) => {
        const loss = data.losses.find((row) => row.year === year)
        return { year, amount: loss?.amount ?? 0, used_before: loss?.used_before ?? 0 }
      }),
    },
  })

  const submit = handleSubmit(async ({ losses }) => {
    try {
      await save.mutateAsync(losses)
      toast.success('Rugi tahun lalu disimpan.')
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan rugi tahun lalu.'))
    }
  })

  return (
    <TaxDialog title={`Rugi Tahun Lalu untuk ${data.year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan" wide>
      <p className="text-[13px] text-[#475569]">
        Isi rugi menurut SPT Tahunan atau surat ketetapan pajak, bukan rugi di pembukuan. Tahun yang memakai PPh final UMKM jangan diisi sebelum bertanya ke konsultan pajak.
        {posted.length > 0 && ` Rugi tahun ${posted.join(', ')} sudah diambil dari hitungan Finlite.`}
      </p>
      <ul className="divide-y divide-[#f1f5f9]">
        {years.map((year, index) => (
          <li key={year} className="grid gap-3 py-3 sm:grid-cols-[70px_1fr_1fr] sm:items-start">
            <span className="text-[13px] font-semibold tabular-nums text-[#24323a] sm:pt-7">{year}</span>
            <TaxField id={`loss-amount-${year}`} label={`Rugi ${year}`} error={errors.losses?.[index]?.amount?.message}>
              <Controller control={control} name={`losses.${index}.amount`} render={({ field }) => (
                <AmountInput id={`loss-amount-${year}`} value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
              )} />
            </TaxField>
            <TaxField id={`loss-used-${year}`} label={`Dipakai sebelum ${data.year}`} error={errors.losses?.[index]?.used_before?.message}>
              <Controller control={control} name={`losses.${index}.used_before`} render={({ field }) => (
                <AmountInput id={`loss-used-${year}`} value={field.value} onChange={field.onChange} blankOnZero={false} className={amountClass} />
              )} />
            </TaxField>
          </li>
        ))}
      </ul>
    </TaxDialog>
  )
}

interface CorporateEntryDialogProps extends YearDialogProps {
  kind: 'correction' | 'credit'
  entry?: FiscalCorrection | TaxCredit
}

/** Koreksi fiskal atau kredit pajak yang diisi sendiri. */
export function CorporateEntryDialog({ data, kind, entry, onClose }: CorporateEntryDialogProps) {
  const { toast } = useToast()
  const isCredit = kind === 'credit'
  const credit = isCredit ? (entry as TaxCredit | undefined) : undefined
  const save = useSaveCorporateEntry(data.year, entry?.id ?? null)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<CorporateEntryFormValues>({
    resolver: zodResolver(corporateEntrySchema(isCredit)),
    defaultValues: { code: entry?.code ?? '', description: entry?.description ?? '', amount: Math.abs(entry?.amount ?? 0), account_id: credit?.account_id ?? undefined, proof_number: credit?.proof_number ?? '' },
  })
  const code = useWatch({ control, name: 'code' })
  const selected = data.codes.find((row) => row.code === code)
  const manual = data.codes.filter((row) => row.manual)

  const submit = handleSubmit(async ({ account_id, proof_number, ...values }) => {
    try {
      await save.mutateAsync(isCredit ? { kind, ...values, account_id, proof_number: proof_number.trim() || null } : { kind, ...values })
      toast.success(isCredit ? 'Kredit pajak disimpan.' : 'Koreksi disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan.'))
    }
  })

  return (
    <TaxDialog title={`${entry ? 'Ubah' : 'Tambah'} ${isCredit ? 'Kredit Pajak' : 'Koreksi'} ${data.year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <TaxField id="corporate-entry-code" label="Jenis" hint={selected && `${selected.sign > 0 ? 'Menambah' : 'Mengurangi'} laba kena pajak. Dasar: ${selected.source}.`} error={errors.code?.message}>
        <select id="corporate-entry-code" {...register('code')} className={selectClass}>
          <option value="">Pilih jenis...</option>
          {isCredit
            ? Object.entries(CREDIT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)
            : [{ sign: 1, label: 'Menambah laba kena pajak' }, { sign: -1, label: 'Mengurangi laba kena pajak' }].map((group) => (
              <optgroup key={group.sign} label={group.label}>
                {manual.filter((row) => row.sign === group.sign).map((row) => <option key={row.code} value={row.code}>{row.code} {row.label}</option>)}
              </optgroup>
            ))}
        </select>
      </TaxField>
      <TaxField id="corporate-entry-description" label={isCredit ? 'Dari siapa' : 'Alasan'} error={errors.description?.message}>
        <Input id="corporate-entry-description" {...register('description')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.description))} placeholder={isCredit ? 'Mis. PPh 22 impor Maret, Bea Cukai' : 'Mis. biaya perjalanan tanpa bukti'} />
      </TaxField>
      <TaxField id="corporate-entry-amount" label="Jumlah" error={errors.amount?.message}>
        <Controller control={control} name="amount" render={({ field }) => (
          <AmountInput id="corporate-entry-amount" value={field.value} onChange={field.onChange} decimals={2} blankOnZero={false} className={amountClass} />
        )} />
      </TaxField>
      {isCredit && (
        <>
          <TaxField id="corporate-entry-account" label="Akun tempat pajak ini tercatat" hint="Akun pajak dibayar di muka. Saldonya dikurangi saat PPh Badan diposting. Pajak yang sudah bersifat final, misalnya PPh 22 agen LPG, tidak boleh diisi di sini.">
            <Controller control={control} name="account_id" render={({ field }) => (
              <SearchableSelect
                cacheKey="coa"
                value={field.value ?? null}
                onChange={(value) => field.onChange(value ?? undefined)}
                onSearch={(query) => coaApi.search(query, { account_type: 'asset', is_active: true })}
                selectedOptions={credit?.account_id && credit.account_name ? [{ value: credit.account_id, label: credit.account_name }] : undefined}
                placeholder="Pilih akun..."
                error={errors.account_id?.message}
              />
            )} />
          </TaxField>
          <TaxField id="corporate-entry-proof" label="Nomor bukti" error={errors.proof_number?.message}>
            <Input id="corporate-entry-proof" {...register('proof_number')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.proof_number))} />
          </TaxField>
        </>
      )}
    </TaxDialog>
  )
}
