import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency, formatDate } from '@/lib/utils'
import { useSaveFiscalAccounts, useSaveFiscalAssets } from '../hooks/useCorporateTax'
import { GROUP_HINTS, GROUP_LABELS, isBuilding, METHOD_LABELS } from '../lib/corporateTax'
import { fiscalAccountSchema, fiscalAssetSchema, type FiscalAccountFormValues, type FiscalAssetFormValues } from '../schemas/corporateTaxSchema'
import type { CorporateYear, FiscalAccount, FiscalAsset } from '../types/corporateTax.types'
import { selectClass, TaxDialog, TaxField } from './TaxDialog'

/** Perlakuan pajak satu akun: diakui, atau dikoreksi seluruhnya atau sebagian. */
export function FiscalAccountDialog({ data, account, onClose }: { data: CorporateYear; account: FiscalAccount; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveFiscalAccounts(data.year)
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FiscalAccountFormValues>({
    resolver: zodResolver(fiscalAccountSchema),
    defaultValues: { correction_code: account.correction_code ?? '', percent: account.percent },
  })
  const [code, percent] = useWatch({ control, name: ['correction_code', 'percent'] })
  const isRevenue = account.type === 'revenue'
  const selected = data.codes.find((row) => row.code === code)

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync([{ account_id: account.id, correction_code: values.correction_code || null, percent: values.correction_code ? values.percent : 100 }])
      toast.success(`Perlakuan pajak ${account.name} disimpan.`)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan perlakuan akun.'))
    }
  })

  return (
    <TaxDialog title={`${account.code} ${account.name}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <p className="text-[13px] text-[#475569]">
        Nilai di pembukuan tahun {data.year}: <span className="font-semibold tabular-nums text-[#24323a]">{formatCurrency(account.amount)}</span>. Pilihan ini berlaku untuk semua tahun. Tahun yang sudah diposting tidak berubah sebelum dihitung ulang.
      </p>
      <TaxField id="fiscal-account-code" label="Menurut pajak" hint={selected ? `Dasar: ${selected.source}.` : undefined}>
        <select id="fiscal-account-code" {...register('correction_code')} className={selectClass}>
          <option value="">{isRevenue ? 'Kena pajak seperti biasa' : 'Boleh jadi pengurang laba'}</option>
          {data.codes.filter((row) => row.for === account.type).map((row) => <option key={row.code} value={row.code}>{row.code} {row.label}</option>)}
        </select>
      </TaxField>
      {selected && (
        <TaxField
          id="fiscal-account-percent"
          label={isRevenue ? 'Bagian yang tidak dihitung lagi (%)' : 'Bagian yang tidak diakui (%)'}
          hint={Number.isFinite(percent) ? `${isRevenue ? 'Mengurangi' : 'Menambah'} laba kena pajak ${formatCurrency((account.amount * percent) / 100)} tahun ini.` : undefined}
          error={errors.percent?.message}
        >
          <Input id="fiscal-account-percent" type="number" step="0.01" min={0} max={100} {...register('percent', { valueAsNumber: true })} className={cn('h-9 w-28 text-right text-[13px] tabular-nums', fieldErrorClass(errors.percent))} />
        </TaxField>
      )}
    </TaxDialog>
  )
}

/** Kelompok harta dan metode penyusutan menurut pajak untuk satu aset. */
export function FiscalAssetDialog({ data, asset, onClose }: { data: CorporateYear; asset: FiscalAsset; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSaveFiscalAssets(data.year)
  const { register, control, handleSubmit, setValue, formState: { isSubmitting } } = useForm<FiscalAssetFormValues>({
    resolver: zodResolver(fiscalAssetSchema),
    defaultValues: { fiscal_group: asset.fiscal_group, method: asset.method },
  })
  const group = useWatch({ control, name: 'fiscal_group' })
  const fixedMethod = isBuilding(group) || group === 'none'

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync([{ fixed_asset_id: asset.id, fiscal_group: values.fiscal_group, method: fixedMethod ? 'straight_line' : values.method }])
      toast.success(`Penyusutan pajak ${asset.name} disimpan.`)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan penyusutan pajak.'))
    }
  })

  return (
    <TaxDialog title={`${asset.number} ${asset.name}`} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan">
      <p className="text-[13px] tabular-nums text-[#475569]">Dibeli {formatDate(asset.acquired_on)} seharga {formatCurrency(asset.cost)}. Menurut pajak, penyusutan mulai di bulan pembelian dan tanpa nilai sisa.</p>
      <TaxField id="fiscal-asset-group" label="Kelompok" hint={GROUP_HINTS[group]}>
        <select id="fiscal-asset-group" {...register('fiscal_group', { onChange: (event) => { if (isBuilding(event.target.value)) setValue('method', 'straight_line') } })} className={selectClass}>
          {Object.entries(GROUP_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </TaxField>
      {!fixedMethod && (
        <TaxField id="fiscal-asset-method" label="Metode" hint="Metode yang sudah dipilih dipakai terus, tidak berganti-ganti tiap tahun (UU PPh Pasal 11 ayat 2).">
          <select id="fiscal-asset-method" {...register('method')} className={selectClass}>
            {Object.entries(METHOD_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </TaxField>
      )}
    </TaxDialog>
  )
}
