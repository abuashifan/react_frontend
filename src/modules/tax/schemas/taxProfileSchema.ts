import { z } from 'zod'

const currentYear = new Date().getFullYear()

export const taxProfileSchema = z.object({
  entity_type: z.enum(['individual', 'sole_company', 'cooperative', 'partnership', 'company', 'other'], { message: 'Pilih bentuk usaha' }),
  income_tax_scheme: z.enum(['final', 'general'], { message: 'Pilih skema PPh' }),
  registered_year: z.string().refine(
    (value) => value === '' || (/^\d{4}$/.test(value) && Number(value) >= 1980 && Number(value) <= currentYear),
    `Isi tahun antara 1980 dan ${currentYear}`,
  ),
  nitku: z.string().regex(/^(\d{22})?$/, 'NITKU terdiri dari 22 angka'),
  signer_name: z.string().max(255),
  signer_position: z.string().max(255),
  signer_tax_number: z.string().regex(/^(\d{15,16})?$/, 'Isi 15 atau 16 angka tanpa titik'),
})

export type TaxProfileFormValues = z.infer<typeof taxProfileSchema>
