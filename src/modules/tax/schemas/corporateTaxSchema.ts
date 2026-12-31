import { z } from 'zod'

const amount = z.number().min(0, 'Tidak boleh kurang dari 0.')

export const corporateSettingsSchema = z.object({
  outside_revenue: amount,
  /** Kolom uang tidak menerima angka minus, jadi untung atau rugi dipilih terpisah. */
  outside_result: z.enum(['profit', 'loss']),
  outside_net_income: amount,
  irregular_income: amount,
  active_months: z.number().int().min(1, 'Isi 1 sampai 12.').max(12, 'Isi 1 sampai 12.'),
  note: z.string().max(500, 'Maksimal 500 huruf.'),
})
export type CorporateSettingsFormValues = z.infer<typeof corporateSettingsSchema>

export const installmentSettingsSchema = z.object({
  before_source: z.enum(['auto', 'manual']),
  installment_before: amount,
  amount_source: z.enum(['auto', 'manual']),
  installment_amount: amount,
})
export type InstallmentSettingsFormValues = z.infer<typeof installmentSettingsSchema>

export const fiscalAccountSchema = z.object({
  /** Kosong = diakui pajak apa adanya. */
  correction_code: z.string(),
  percent: z.number({ message: 'Isi lebih dari 0 sampai 100.' }).gt(0, 'Isi lebih dari 0 sampai 100.').max(100, 'Isi lebih dari 0 sampai 100.'),
})
export type FiscalAccountFormValues = z.infer<typeof fiscalAccountSchema>

export const fiscalAssetSchema = z.object({
  fiscal_group: z.enum(['group_1', 'group_2', 'group_3', 'group_4', 'building_permanent', 'building_temporary', 'none']),
  method: z.enum(['straight_line', 'declining_balance']),
})
export type FiscalAssetFormValues = z.infer<typeof fiscalAssetSchema>

export const fiscalLossesSchema = z.object({
  losses: z.array(z.object({ year: z.number(), amount, used_before: amount }).refine((row) => row.used_before <= row.amount, { path: ['used_before'], message: 'Tidak boleh lebih besar dari ruginya.' })),
})
export type FiscalLossesFormValues = z.infer<typeof fiscalLossesSchema>

export function corporateEntrySchema(isCredit: boolean) {
  return z.object({
    code: z.string().min(1, 'Pilih jenisnya.'),
    description: z.string().trim().min(1, 'Keterangan wajib diisi.').max(255, 'Maksimal 255 huruf.'),
    amount: z.number().gt(0, 'Isi jumlah lebih dari 0.'),
    account_id: z.number().optional().refine((value) => !isCredit || value !== undefined, 'Akun wajib dipilih.'),
    proof_number: z.string().max(60, 'Maksimal 60 huruf.'),
  })
}
export type CorporateEntryFormValues = z.infer<ReturnType<typeof corporateEntrySchema>>
