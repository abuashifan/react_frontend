import { z } from 'zod'

export const salesInvoiceSchema = z.object({
  invoice_number: z.string().nullable().optional(),
  customer_id: z.number({ message: 'Pelanggan wajib dipilih' }),
  date: z.string().min(1, 'Tanggal wajib diisi'),
  due_date: z.string().nullable().optional(),
  payment_term_id: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  is_taxable: z.boolean().optional(),
  tax_id: z.number().nullable().optional(),
})

export type SalesInvoiceFormValues = z.infer<typeof salesInvoiceSchema>
