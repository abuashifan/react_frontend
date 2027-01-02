import { z } from 'zod'

export const salesInvoiceSchema = z.object({
  invoice_number: z.string().nullable().optional(),
  customer_id: z.number({ message: 'Pelanggan wajib dipilih' }),
  date: z.string().min(1, 'Tanggal wajib diisi'),
  due_date: z.string().nullable().optional(),
  payment_term_id: z.number().nullable().optional(),
  external_reference: z.string().max(190, 'Nomor bukti maksimal 190 huruf').nullable().optional(),
  notes: z.string().nullable().optional(),
  is_taxable: z.boolean().optional(),
  tax_included: z.boolean().optional(),
  untaxed_reason: z.string().max(255, 'Alasan maksimal 255 huruf').nullable().optional(),
})

export type SalesInvoiceFormValues = z.infer<typeof salesInvoiceSchema>
