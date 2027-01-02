import { z } from 'zod'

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

export const umkmSettledSchema = z.object({
  months: z.array(z.object({ period: z.string(), checked: z.boolean(), amount, note: z.string().max(200, 'Maksimal 200 huruf.') })
    .refine((month) => !month.checked || month.amount > 0, { path: ['amount'], message: 'Isi jumlah yang dibayar.' })),
})
export type UmkmSettledFormValues = z.infer<typeof umkmSettledSchema>
