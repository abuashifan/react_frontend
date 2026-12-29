import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FieldError } from '@/components/shared/form/FieldError'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatDate } from '@/lib/utils'
import { useTaxProfile, useTaxRules, useUpdateTaxProfile } from '../hooks/useTaxProfile'
import { taxProfileSchema, type TaxProfileFormValues } from '../schemas/taxProfileSchema'
import type { TaxAddon, TaxEntityType, TaxProfileData } from '../types/tax.types'

const ENTITY_LABELS: Record<TaxEntityType, string> = {
  individual: 'Orang pribadi (usaha perorangan)',
  sole_company: 'PT Perorangan',
  cooperative: 'Koperasi',
  partnership: 'CV atau Firma',
  company: 'PT',
  other: 'Lainnya (yayasan, BUMDes, dan sejenisnya)',
}

const labelClass = 'text-[11px] font-semibold uppercase tracking-wide text-[#64748b]'
const selectClass = 'h-9 rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60'

const TEXT_FIELDS: { name: 'registered_year' | 'nitku' | 'signer_name' | 'signer_position' | 'signer_tax_number'; label: string; hint?: string; numeric?: boolean }[] = [
  { name: 'registered_year', label: 'Tahun Terdaftar NPWP', hint: 'Menentukan sisa masa skema final.', numeric: true },
  { name: 'nitku', label: 'NITKU', hint: '22 angka, tertulis di Coretax.', numeric: true },
  { name: 'signer_name', label: 'Nama Penanda Tangan' },
  { name: 'signer_position', label: 'Jabatan' },
  { name: 'signer_tax_number', label: 'NPWP/NIK Penanda Tangan', numeric: true },
]

function ContactButton({ addon, label }: { addon: TaxAddon; label: string }) {
  if (!addon.contact_url) return <span className="text-[13px] text-[#64748b]">Hubungi penyedia aplikasi.</span>
  return (
    <Button asChild className="h-9 bg-[#5c9ead] px-5 text-[13px] hover:bg-[#4a8a9b]">
      <a href={addon.contact_url} target="_blank" rel="noreferrer">{label}</a>
    </Button>
  )
}

function AddonStatus({ addon }: { addon: TaxAddon }) {
  if (addon.active) {
    const text = addon.state === 'grace'
      ? `Masa langganan berakhir ${formatDate(addon.ends_at)}. Perpanjang supaya tetap bisa mengisi.`
      : `${addon.is_trial ? 'Masa coba' : 'Aktif'} sampai ${formatDate(addon.ends_at)}.`
    return (
      <div className={cn('rounded-md border px-4 py-3 text-[12px]', addon.state === 'grace' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-[#d9e2e5] bg-white text-[#64748b]')}>
        <span className="font-semibold">Add-on Pajak.</span> {text}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
      <span>Langganan add-on Pajak sudah berakhir. Data tetap bisa dibaca, tetapi tidak bisa diubah.</span>
      <ContactButton addon={addon} label="Perpanjang" />
    </div>
  )
}

/** Profil pajak perusahaan. Sebelum add-on dibeli, isinya layar untuk mengaktifkan. */
export default function TaxProfilePage() {
  const { data, isLoading, isError } = useTaxProfile()
  const addon = data?.data.addon

  return (
    <WorkspaceLayout title="Profil Pajak" breadcrumb={[{ label: 'Pajak' }, { label: 'Profil Pajak' }]}>
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat profil pajak. Muat ulang halaman.</div>}
      {data && addon && (addon.state === 'none' && !addon.active ? (
        <div className="rounded-lg border border-[#d9e2e5] bg-white">
          <EmptyState
            title="Add-on Pajak belum aktif"
            description="Add-on ini untuk pajak penghasilan usaha. PPN sudah termasuk di aplikasi dan tidak memerlukannya."
            action={<ContactButton addon={addon} label="Aktifkan Add-on" />}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <AddonStatus addon={addon} />
          <TaxProfileForm data={data.data} />
          <TaxAccounts data={data.data} />
        </div>
      ))}
    </WorkspaceLayout>
  )
}

function TaxProfileForm({ data }: { data: TaxProfileData }) {
  const { toast } = useToast()
  const { can } = usePermission()
  const canEdit = data.addon.active && can('tax.profile.edit')
  const update = useUpdateTaxProfile()
  const { data: rules } = useTaxRules()
  const { profile } = data

  const { register, handleSubmit, control, setError, reset, formState: { errors, isDirty } } = useForm<TaxProfileFormValues>({
    resolver: zodResolver(taxProfileSchema),
    defaultValues: {
      entity_type: profile.entity_type ?? undefined,
      income_tax_scheme: profile.income_tax_scheme ?? undefined,
      registered_year: profile.registered_year?.toString() ?? '',
      nitku: profile.nitku ?? '',
      signer_name: profile.signer_name ?? '',
      signer_position: profile.signer_position ?? '',
      signer_tax_number: profile.signer_tax_number ?? '',
    },
  })
  const [entityType, scheme] = useWatch({ control, name: ['entity_type', 'income_tax_scheme'] })
  const finalRule = rules?.data.find((rule) => rule.code === 'pph_final_umkm.rate')
  const notEligible = scheme === 'final' && Boolean(entityType) && finalRule?.conditions?.entity_types?.includes(entityType) === false

  const save = async (values: TaxProfileFormValues) => {
    try {
      await update.mutateAsync({
        entity_type: values.entity_type,
        income_tax_scheme: values.income_tax_scheme,
        registered_year: values.registered_year ? Number(values.registered_year) : null,
        nitku: values.nitku || null,
        signer_name: values.signer_name || null,
        signer_position: values.signer_position || null,
        signer_tax_number: values.signer_tax_number || null,
      })
      reset(values)
      toast.success('Profil pajak disimpan.')
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan profil pajak.'))
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(save)(event)}>
      <FormSection title="Data Pajak Perusahaan">
        <div className="flex flex-col gap-1">
          <Label htmlFor="tax-entity" className={labelClass}>Bentuk Usaha <span className="text-red-500">*</span></Label>
          <select id="tax-entity" {...register('entity_type')} disabled={!canEdit} className={cn(selectClass, fieldErrorClass(errors.entity_type))}>
            <option value="">Pilih...</option>
            {Object.entries(ENTITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <FieldError message={errors.entity_type?.message} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="tax-scheme" className={labelClass}>Skema PPh <span className="text-red-500">*</span></Label>
          <select id="tax-scheme" {...register('income_tax_scheme')} disabled={!canEdit} className={cn(selectClass, fieldErrorClass(errors.income_tax_scheme))}>
            <option value="">Pilih...</option>
            <option value="final">PPh final UMKM (dari omzet)</option>
            <option value="general">Tarif umum (dari laba)</option>
          </select>
          <FieldError message={errors.income_tax_scheme?.message} />
        </div>
        {notEligible && finalRule && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800 md:col-span-2">
            Sejak {formatDate(finalRule.effective_from)}, skema final hanya untuk orang pribadi, PT perorangan, dan koperasi ({finalRule.source}). Bentuk usaha lain hanya boleh memakainya sampai sisa jangka waktunya habis. Pastikan ke konsultan pajak Anda.
          </div>
        )}
        <div className="flex flex-col gap-1">
          <Label htmlFor="tax-npwp" className={labelClass}>NPWP Perusahaan</Label>
          <Input id="tax-npwp" value={data.company_tax_number ?? ''} placeholder="Belum diisi" readOnly className="h-9 bg-[#f8fafc] text-[13px] tabular-nums" />
          <p className="text-[11px] text-[#64748b]">Diubah di Pengaturan &gt; Perusahaan.</p>
        </div>
        {TEXT_FIELDS.map((field) => (
          <div key={field.name} className="flex flex-col gap-1">
            <Label htmlFor={`tax-${field.name}`} className={labelClass}>{field.label}</Label>
            <Input
              id={`tax-${field.name}`}
              {...register(field.name)}
              inputMode={field.numeric ? 'numeric' : undefined}
              disabled={!canEdit}
              className={cn('h-9 text-[13px]', field.numeric && 'tabular-nums', fieldErrorClass(errors[field.name]))}
            />
            {field.hint && <p className="text-[11px] text-[#64748b]">{field.hint}</p>}
            <FieldError message={errors[field.name]?.message} />
          </div>
        ))}
        {canEdit && (
          <div className="flex justify-end md:col-span-2">
            <Button type="submit" disabled={update.isPending || !isDirty} className="h-9 bg-[#e39774] px-5 text-[13px] hover:bg-[#d4845e]">
              {update.isPending ? 'Menyimpan...' : 'Simpan Profil'}
            </Button>
          </div>
        )}
      </FormSection>
    </form>
  )
}

function TaxAccounts({ data }: { data: TaxProfileData }) {
  const navigate = useNavigate()
  const { can } = usePermission()
  const missing = data.accounts.filter((account) => account.account_code === null).length

  return (
    <FormSection title="Akun Pajak Penghasilan" columns={1}>
      <p className="text-[12px] text-[#64748b]">
        {missing > 0
          ? `${missing} akun belum dipilih. Buat akunnya di Data Utama > Akun bila belum ada, lalu pilih di Pemetaan Akun.`
          : 'Semua akun sudah dipilih.'}
      </p>
      <ul className="divide-y divide-[#f1f5f9] text-[13px]">
        {data.accounts.map((account) => (
          <li key={account.key} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
            <span className="text-[#24323a]">{account.label}</span>
            {account.account_code === null
              ? <span className="text-amber-700">Belum dipilih</span>
              : <span className="tabular-nums text-[#64748b]">{account.account_code} {account.account_name}</span>}
          </li>
        ))}
      </ul>
      {can('settings.account_mapping.view') && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => navigate('/settings/account-mapping')}>Buka Pemetaan Akun</Button>
        </div>
      )}
    </FormSection>
  )
}
