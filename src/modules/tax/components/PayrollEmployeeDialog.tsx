import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AmountInput } from '@/components/shared/form/AmountInput'
import { SearchableSelect } from '@/components/shared/form/SearchableSelect'
import { Input } from '@/components/ui/input'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { applyApiValidationErrors, getApiErrorMessage } from '@/lib/apiError'
import { cn, fieldErrorClass, formatCurrency } from '@/lib/utils'
import { coaApi } from '@/modules/master-data/services/coaApi'
import { departemenApi } from '@/modules/master-data/services/departemenApi'
import { kontakApi } from '@/modules/master-data/services/kontakApi'
import { useSavePayrollEmployee } from '../hooks/usePayrollTax'
import { KIND_HINTS, KIND_LABELS } from '../lib/payrollTax'
import { payrollEmployeeSchema, type PayrollEmployeeFormValues } from '../schemas/payrollTaxSchema'
import type { PayrollEmployee, PayrollYear } from '../types/payrollTax.types'
import { amountClass, selectClass, TaxDialog, TaxField } from './TaxDialog'

interface PayrollEmployeeDialogProps {
  data: PayrollYear
  employee?: PayrollEmployee
  onClose: () => void
}

type AmountName = 'outside_gross' | 'outside_deductions' | 'outside_tax' | 'prior_net' | 'prior_tax'

/** Data yang menentukan PPh 21 seseorang. Nama dan NIK-nya disimpan di Kontak. */
export function PayrollEmployeeDialog({ data, employee, onClose }: PayrollEmployeeDialogProps) {
  const { toast } = useToast()
  const { can } = usePermission()
  const save = useSavePayrollEmployee(data.year, employee?.id ?? null)
  const hasHistory = employee !== undefined && (employee.outside_months > 0 || employee.prior_net > 0 || employee.annualized)
  const [showHistory, setShowHistory] = useState(hasHistory)
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<PayrollEmployeeFormValues>({
    resolver: zodResolver(payrollEmployeeSchema),
    defaultValues: {
      contact_source: 'existing', contact_id: employee?.contact_id, name: employee?.name ?? '', tax_number: employee?.tax_number ?? '', kind: employee?.kind ?? 'permanent', position: employee?.position ?? '',
      start_period: employee?.start_period ?? '', last_period: employee?.last_period ?? '', tax_borne: employee?.tax_borne ?? 'employee', object_code: employee?.object_code ?? data.object_codes[0].code,
      expense_account_id: employee?.expense_account_id ?? null, department_id: employee?.department_id ?? null, ptkp_status: employee?.ptkp_status ?? 'TK/0',
      outside_months: employee?.outside_months ?? 0, outside_gross: employee?.outside_gross ?? 0, outside_deductions: employee?.outside_deductions ?? 0, outside_tax: employee?.outside_tax ?? 0,
      prior_net: employee?.prior_net ?? 0, prior_tax: employee?.prior_tax ?? 0, annualized: employee?.annualized ?? false,
    },
  })
  const [kind, contactSource] = useWatch({ control, name: ['kind', 'contact_source'] })
  const permanent = kind === 'permanent'
  const usesPtkp = permanent || kind === 'monthly'

  const submit = handleSubmit(async ({ contact_source, ...values }) => {
    try {
      await save.mutateAsync({
        ...values,
        contact_id: employee ? employee.contact_id : contact_source === 'new' ? null : values.contact_id ?? null,
        name: values.name.trim() || null, tax_number: values.tax_number.trim() || null, position: values.position.trim() || null,
        start_period: values.start_period || null, last_period: values.last_period || null, object_code: kind === 'non_employee' ? values.object_code : null,
      })
      toast.success('Data karyawan disimpan.')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan data karyawan.'))
    }
  }, (invalid) => {
    // Kesalahan di bagian yang terlipat harus terlihat.
    if (Object.keys(invalid).some((key) => key.startsWith('outside_') || key.startsWith('prior_'))) setShowHistory(true)
  })

  const amountField = (name: AmountName, label: string, hint?: string) => (
    <TaxField id={`employee-${name}`} label={label} hint={hint} error={errors[name]?.message}>
      <Controller control={control} name={name} render={({ field }) => <AmountInput id={`employee-${name}`} value={field.value} onChange={field.onChange} decimals={2} blankOnZero={false} className={amountClass} />} />
    </TaxField>
  )

  return (
    <TaxDialog title={employee ? `Ubah ${employee.name}` : 'Tambah Karyawan'} onClose={onClose} onSubmit={(event) => void submit(event)} isSubmitting={isSubmitting} submitLabel="Simpan" wide>
      {!employee && (
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <TaxField id="employee-source" label="Ambil dari">
            <select id="employee-source" {...register('contact_source')} className={selectClass}>
              <option value="existing">Kontak yang ada</option>
              {can('master_data.contacts.create') && <option value="new">Orang baru</option>}
            </select>
          </TaxField>
          {contactSource === 'existing' ? (
            <TaxField id="employee-contact" label="Kontak">
              <Controller control={control} name="contact_id" render={({ field }) => (
                <SearchableSelect cacheKey="contact" value={field.value ?? null} onChange={(value) => field.onChange(value ?? undefined)} onSearch={(query) => kontakApi.search(query)} placeholder="Pilih orangnya..." error={errors.contact_id?.message} />
              )} />
            </TaxField>
          ) : (
            <TaxField id="employee-name" label="Nama" hint="Ikut dibuatkan di Kontak." error={errors.name?.message}>
              <Input id="employee-name" {...register('name')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.name))} />
            </TaxField>
          )}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TaxField id="employee-tax-number" label="NIK" hint={!employee && contactSource === 'existing' ? 'Kosongkan bila NIK-nya sudah ada di Kontak.' : 'Tanpa NIK atau NPWP, pajaknya 20% lebih tinggi.'} error={errors.tax_number?.message}>
          <Input id="employee-tax-number" {...register('tax_number')} inputMode="numeric" className={cn('h-9 text-[13px] tabular-nums', fieldErrorClass(errors.tax_number))} placeholder="16 angka" />
        </TaxField>
        <TaxField id="employee-position" label="Jabatan" error={errors.position?.message}>
          <Input id="employee-position" {...register('position')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.position))} />
        </TaxField>
      </div>
      <TaxField id="employee-kind" label="Jenis" hint={KIND_HINTS[kind]}>
        <select id="employee-kind" {...register('kind')} className={selectClass}>
          {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </TaxField>
      {usesPtkp && (
        <TaxField
          id="employee-ptkp"
          label={`Status keluarga per 1 Januari ${data.year} (PTKP)`}
          hint="TK = tidak kawin, K = kawin, angkanya jumlah tanggungan (paling banyak 3). Karyawati yang kawin memakai TK/0, kecuali ada surat dari kecamatan bahwa suaminya tidak berpenghasilan. Perubahan di tengah tahun baru berlaku tahun depan."
        >
          <select id="employee-ptkp" {...register('ptkp_status')} className={selectClass}>
            {data.ptkp.map((row) => <option key={row.status} value={row.status}>{row.status}, tidak kena pajak {formatCurrency(row.amount)} setahun, tarif {row.category}</option>)}
          </select>
        </TaxField>
      )}
      {kind === 'non_employee' && (
        <TaxField id="employee-object" label="Jenis jasa" hint="Menentukan kode objek pajak di bukti potongnya." error={errors.object_code?.message}>
          <select id="employee-object" {...register('object_code')} className={selectClass}>
            {data.object_codes.map((row) => <option key={row.code} value={row.code}>{row.label}</option>)}
          </select>
        </TaxField>
      )}
      <TaxField id="employee-borne" label="Pajaknya ditanggung" hint="Bila ditanggung perusahaan, Finlite menambah tunjangan pajak yang sama besar dengan pajaknya (gross-up). Tunjangan itu ikut menjadi penghasilan karyawan.">
        <select id="employee-borne" {...register('tax_borne')} className={selectClass}>
          <option value="employee">Karyawan, dipotong dari gajinya</option>
          <option value="company">Perusahaan, gaji bersih tidak berkurang</option>
        </select>
      </TaxField>
      <div className="grid gap-4 sm:grid-cols-2">
        <TaxField id="employee-start" label="Mulai bekerja" hint="Kosongkan bila sudah lama bekerja." error={errors.start_period?.message}>
          <Input id="employee-start" type="month" {...register('start_period')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.start_period))} />
        </TaxField>
        <TaxField id="employee-last" label="Bulan gaji terakhir" hint="Isi hanya bila sudah berhenti. Pajaknya dihitung ulang di bulan ini." error={errors.last_period?.message}>
          <Input id="employee-last" type="month" {...register('last_period')} className={cn('h-9 text-[13px]', fieldErrorClass(errors.last_period))} />
        </TaxField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TaxField id="employee-expense" label="Akun beban" hint="Kosong = akun Beban Gaji di Pemetaan Akun.">
          <Controller control={control} name="expense_account_id" render={({ field }) => (
            <SearchableSelect cacheKey="coa" value={field.value} onChange={field.onChange} onSearch={(query) => coaApi.search(query, { account_type: 'expense', is_active: true })} selectedOptions={employee?.expense_account_id && employee.expense_account_name ? [{ value: employee.expense_account_id, label: employee.expense_account_name }] : undefined} placeholder="Beban Gaji" error={errors.expense_account_id?.message} />
          )} />
        </TaxField>
        <TaxField id="employee-department" label="Departemen">
          <Controller control={control} name="department_id" render={({ field }) => (
            <SearchableSelect cacheKey="department" value={field.value} onChange={field.onChange} onSearch={departemenApi.search} selectedOptions={employee?.department_id && employee.department_name ? [{ value: employee.department_id, label: employee.department_name }] : undefined} placeholder="Tidak ada" error={errors.department_id?.message} />
          )} />
        </TaxField>
      </div>
      {permanent && !showHistory && <button type="button" className="justify-self-start text-[12px] text-[#5c9ead] hover:underline" onClick={() => setShowHistory(true)}>Ada gaji tahun {data.year} sebelum memakai Finlite, atau dari tempat kerja lain?</button>}
      {permanent && showHistory && (
        <>
          <fieldset className="grid gap-4 border-t border-[#d9e2e5] pt-4">
            <legend className="sr-only">Gaji sebelum memakai Finlite</legend>
            <p className="text-[13px] font-semibold text-[#24323a]">Gaji tahun {data.year} sebelum memakai Finlite<span className="block text-[12px] font-normal text-[#64748b]">Dari perusahaan ini juga. Dipakai saat pajaknya dihitung ulang setahun.</span></p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TaxField id="employee-outside-months" label="Berapa bulan" error={errors.outside_months?.message}>
                <Input id="employee-outside-months" type="number" min={0} max={11} {...register('outside_months', { valueAsNumber: true })} className={cn('h-9 text-right text-[13px] tabular-nums', fieldErrorClass(errors.outside_months))} />
              </TaxField>
              {amountField('outside_gross', 'Jumlah penghasilan bruto')}
              {amountField('outside_deductions', 'Iuran pensiun, JHT, dan zakat', 'Yang dipotong dari gaji karyawan.')}
              {amountField('outside_tax', 'PPh 21 yang sudah dipotong')}
            </div>
          </fieldset>
          <fieldset className="grid gap-4 border-t border-[#d9e2e5] pt-4">
            <legend className="sr-only">Dari tempat kerja sebelumnya</legend>
            <p className="text-[13px] font-semibold text-[#24323a]">Dari tempat kerja sebelumnya di tahun {data.year}<span className="block text-[12px] font-normal text-[#64748b]">Isi hanya bila karyawan menyerahkan bukti potong BPA1 dari sana.</span></p>
            <div className="grid gap-4 sm:grid-cols-2">
              {amountField('prior_net', 'Penghasilan neto', 'BPA1 nomor 13.')}
              {amountField('prior_tax', 'PPh 21 yang terutang', 'BPA1 nomor 19.')}
            </div>
          </fieldset>
          <label className="flex items-start gap-2 text-[13px] text-[#24323a]">
            <input type="checkbox" {...register('annualized')} className="mt-0.5 h-4 w-4 accent-[#5c9ead]" />
            <span>Hanya sebagian tahun menjadi wajib pajak Indonesia<span className="block text-[12px] text-[#64748b]">Centang hanya bila orangnya baru datang ke Indonesia, pergi selamanya, atau meninggal di tahun ini. Pindah kerja biasa jangan dicentang.</span></span>
          </label>
        </>
      )}
    </TaxDialog>
  )
}
