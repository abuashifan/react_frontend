import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency } from '@/lib/utils'
import { useSaveRevenueAccounts, useSaveUmkmYear } from '../hooks/useUmkmTax'
import { revenueAccountsSchema, umkmYearSchema, type RevenueAccountsFormValues, type UmkmYearFormValues } from '../schemas/umkmTaxSchema'
import type { UmkmYear } from '../types/umkmTax.types'
import { TaxDialog, TaxField } from './TaxDialog'
import { TREATMENT_LABELS } from './umkmLabels'

const inputClass = 'h-9 w-full rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring'

/** Omzet tahun lalu (untuk batas setahun) dan apakah retur mengurangi omzet. */
export function UmkmYearDialog({ data, onClose }: { data: UmkmYear; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveUmkmYear(data.year)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<UmkmYearFormValues>({
    resolver: zodResolver(umkmYearSchema),
    defaultValues: {
      previous_year_source: data.previous_year_turnover === null ? 'recorded' : 'manual',
      previous_year_turnover: data.previous_year_turnover ?? data.recorded_previous_year_turnover,
      deduct_returns: data.deduct_returns ? 'yes' : 'no',
    },
  })
  const source = useWatch({ control, name: 'previous_year_source' })

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        previous_year_turnover: values.previous_year_source === 'manual' ? values.previous_year_turnover : null,
        deduct_returns: values.deduct_returns === 'yes',
      })
      toast.success('Pengaturan omzet disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan pengaturan omzet.'))
    }
  })

  return (
    <TaxDialog title={`Pengaturan Omzet ${data.year}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <TaxField id="umkm-previous-source" label={`Omzet tahun ${data.year - 1}`} hint="Dipakai untuk memeriksa batas omzet setahun. Isi sendiri bila sebagian omzet di luar Finlite, atau bila omzet suami/istri dan PT perorangan milik sendiri harus digabung.">
        <select id="umkm-previous-source" {...register('previous_year_source')} className={inputClass}>
          <option value="recorded">Dari catatan di Finlite ({formatCurrency(data.recorded_previous_year_turnover)})</option>
          <option value="manual">Isi sendiri</option>
        </select>
      </TaxField>
      {source === 'manual' && (
        <TaxField id="umkm-previous-turnover" label="Jumlah omzet setahun" error={errors.previous_year_turnover?.message}>
          <Controller control={control} name="previous_year_turnover" render={({ field }) => (
            <AmountInput id="umkm-previous-turnover" value={field.value} onChange={field.onChange} blankOnZero={false} className={`${inputClass} text-right tabular-nums`} />
          )} />
        </TaxField>
      )}
      <TaxField id="umkm-returns" label="Retur penjualan" hint="Peraturan menyebut omzet dihitung sebelum potongan, tetapi tidak menyebut retur. Karena belum jelas, pilihan awalnya tidak dikurangkan. Tanyakan ke konsultan pajak sebelum mengubahnya.">
        <select id="umkm-returns" {...register('deduct_returns')} className={inputClass}>
          <option value="no">Tidak mengurangi omzet</option>
          <option value="yes">Mengurangi omzet di bulan returnya</option>
        </select>
      </TaxField>
    </TaxDialog>
  )
}

/** Memilih akun pendapatan mana yang termasuk omzet 0,5%. */
export function RevenueAccountsDialog({ data, onClose }: { data: UmkmYear; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveRevenueAccounts()
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<RevenueAccountsFormValues>({
    resolver: zodResolver(revenueAccountsSchema),
    defaultValues: { accounts: data.accounts.map(({ id, treatment }) => ({ account_id: id, treatment })) },
  })

  const submit = handleSubmit(async ({ accounts }) => {
    try {
      await save.mutateAsync(accounts)
      toast.success('Pilihan akun disimpan.')
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan pilihan akun.'))
    }
  })

  return (
    <TaxDialog title="Akun yang Dihitung sebagai Omzet" onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan" wide>
      <p className="text-[12px] text-[#64748b]">
        Pilihan awal ditebak dari nama akun. Periksa, lalu simpan. Pilihan ini berlaku untuk semua bulan. Bulan yang sudah diposting tidak berubah sebelum dihitung ulang.
      </p>
      <ul className="divide-y divide-[#f1f5f9]">
        {data.accounts.map((account, index) => (
          <li key={account.id} className="grid gap-1 py-2 text-[13px] sm:grid-cols-[1fr_230px] sm:items-center sm:gap-3">
            <label htmlFor={`umkm-account-${account.id}`} className="text-[#24323a]">
              <span className="tabular-nums text-[#64748b]">{account.code}</span> {account.name}
              {account.is_guess && <span className="ml-1 text-[11px] text-amber-700">(tebakan)</span>}
            </label>
            <select id={`umkm-account-${account.id}`} {...register(`accounts.${index}.treatment`)} className={inputClass}>
              {Object.entries(TREATMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </TaxDialog>
  )
}
