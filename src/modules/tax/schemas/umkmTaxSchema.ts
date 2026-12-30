import { z } from 'zod'
import { formatCurrency } from '@/lib/utils'

const amount = z.number().min(0, 'Tidak boleh kurang dari 0.')

export const umkmYearSchema = z.object({
  previous_year_source: z.enum(['recorded', 'manual']),
  previous_year_turnover: amount,
  deduct_returns: z.enum(['no', 'yes']),
})
export type UmkmYearFormValues = z.infer<typeof umkmYearSchema>

export const umkmMonthSchema = z.object({
  outside_turnover: amount,
  excluded_turnover: amount,
  withheld_tax: amount,
  note: z.string().max(500, 'Maksimal 500 huruf.'),
})
export type UmkmMonthFormValues = z.infer<typeof umkmMonthSchema>

export const revenueAccountsSchema = z.object({
  accounts: z.array(z.object({
    account_id: z.number(),
    treatment: z.enum(['turnover', 'returns', 'discounts', 'other_final', 'not_turnover']),
  })),
})
export type RevenueAccountsFormValues = z.infer<typeof revenueAccountsSchema>

export function umkmPaymentSchema(remaining: number, period: string) {
  return z.object({
    payment_date: z.string().min(1, 'Tanggal wajib diisi.').refine((value) => value >= `${period}-01`, 'Tidak boleh sebelum bulan pajaknya.'),
    cash_bank_account_id: z.number({ message: 'Akun kas/bank wajib dipilih.' }),
    amount: z.number().positive('Isi jumlah lebih dari 0.').max(remaining + 0.004, `Maksimal ${formatCurrency(remaining)}.`),
    billing_code: z.string().regex(/^(\d{15})?$/, 'Kode billing terdiri dari 15 angka.'),
    ntpn: z.string().regex(/^([A-Za-z0-9]{16})?$/, 'NTPN terdiri dari 16 huruf dan angka.'),
    note: z.string().max(500, 'Maksimal 500 huruf.'),
  })
}
export type UmkmPaymentFormValues = z.infer<ReturnType<typeof umkmPaymentSchema>>
