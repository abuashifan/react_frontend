import { z } from 'zod'

const amount = z.number().min(0, 'Tidak boleh kurang dari 0.')
const month = z.string().refine((value) => value === '' || /^20\d{2}-(0[1-9]|1[0-2])$/.test(value), 'Pilih bulan dan tahun.')

export const payrollEmployeeSchema = z.object({
  /** Diisi dari kontak yang sudah ada, atau membuat kontak baru. */
  contact_source: z.enum(['existing', 'new']),
  contact_id: z.number().optional(),
  name: z.string().max(255, 'Maksimal 255 huruf.'),
  tax_number: z.string().refine((value) => value.trim() === '' || [15, 16].includes(value.replace(/\D/g, '').length), 'NIK harus 16 angka. NPWP lama 15 angka.'),
  kind: z.enum(['permanent', 'monthly', 'daily', 'non_employee']),
  position: z.string().max(100, 'Maksimal 100 huruf.'),
  start_period: month,
  last_period: month,
  tax_borne: z.enum(['employee', 'company']),
  object_code: z.string(),
  expense_account_id: z.number().nullable(),
  department_id: z.number().nullable(),
  ptkp_status: z.enum(['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3']),
  outside_months: z.number({ message: 'Isi 0 sampai 11.' }).int('Isi 0 sampai 11.').min(0, 'Isi 0 sampai 11.').max(11, 'Isi 0 sampai 11.'),
  outside_gross: amount,
  outside_deductions: amount,
  outside_tax: amount,
  prior_net: amount,
  prior_tax: amount,
  annualized: z.boolean(),
}).superRefine((value, context) => {
  if (value.contact_source === 'existing' && value.contact_id === undefined) context.addIssue({ code: 'custom', path: ['contact_id'], message: 'Pilih kontaknya.' })
  if (value.contact_source === 'new' && value.name.trim() === '') context.addIssue({ code: 'custom', path: ['name'], message: 'Nama wajib diisi.' })
  if (value.last_period !== '' && value.start_period !== '' && value.last_period < value.start_period) context.addIssue({ code: 'custom', path: ['last_period'], message: 'Tidak boleh sebelum bulan mulai bekerja.' })
  if (value.outside_gross > 0 && value.outside_months === 0) context.addIssue({ code: 'custom', path: ['outside_months'], message: 'Isi jumlah bulannya.' })
})
export type PayrollEmployeeFormValues = z.infer<typeof payrollEmployeeSchema>

export const payrollLineSchema = z.object({
  salary: amount, allowance: amount, bonus: amount, insurance: amount, in_kind: amount,
  pension: amount, zakat: amount, other_deduction: amount, excluded_amount: amount,
  days: z.number({ message: 'Isi 1 sampai 31.' }).int('Isi 1 sampai 31.').min(0, 'Isi 1 sampai 31.').max(31, 'Isi 1 sampai 31.'),
})
export type PayrollLineFormValues = z.infer<typeof payrollLineSchema>

export function payrollPostSchema(period: string) {
  return z.object({
    journal_mode: z.enum(['full', 'tax_only', 'none']),
    credit_source: z.enum(['cash', 'payable']),
    credit_account_id: z.number().optional(),
    journal_date: z.string(),
  }).superRefine((value, context) => {
    if (value.journal_mode === 'full' && value.credit_account_id === undefined) context.addIssue({ code: 'custom', path: ['credit_account_id'], message: 'Akun wajib dipilih.' })
    if (value.journal_mode !== 'none' && !value.journal_date.startsWith(period)) context.addIssue({ code: 'custom', path: ['journal_date'], message: 'Tanggalnya harus di dalam bulan gajinya.' })
  })
}
export type PayrollPostFormValues = z.infer<ReturnType<typeof payrollPostSchema>>
