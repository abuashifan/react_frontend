import { z } from 'zod'

export const salesReceiptSchema = z.object({
  customer_id: z.number({ message: 'Pelanggan wajib dipilih' }),
  date: z.string().min(1, 'Tanggal wajib diisi'),
  cash_bank_account_id: z.number({ message: 'Akun kas/bank wajib dipilih' }),
  amount: z.number().min(1, 'Jumlah pembayaran harus lebih dari 0'),
  external_reference: z.string().max(190, 'Nomor bukti maksimal 190 huruf').nullable().optional(),
  notes: z.string().nullable().optional(),
})

export type SalesReceiptFormValues = z.infer<typeof salesReceiptSchema>
