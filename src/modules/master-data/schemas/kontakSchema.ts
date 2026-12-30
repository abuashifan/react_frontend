import { z } from 'zod'

export const kontakSchema = z.object({
  contact_code: z.string().optional(),
  name: z.string().min(1, 'Nama wajib diisi'),
  contact_type: z.enum(['customer', 'supplier', 'both']),
  phone: z.string().optional(),
  email: z.string().email('Format email tidak valid').optional().or(z.literal('')),
  address: z.string().optional(),
  tax_number: z.string().optional(),
  tax_id_type: z.enum(['npwp', 'nik']).nullable().optional(),
  construction_certificate: z.enum(['none', 'small', 'medium_large']).nullable().optional(),
  price_includes_tax: z.boolean().optional(),
  payment_term_id: z.number().nullable().optional(),
})

export type KontakFormValues = z.infer<typeof kontakSchema>
