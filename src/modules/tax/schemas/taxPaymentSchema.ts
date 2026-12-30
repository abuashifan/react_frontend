import { z } from 'zod'
import { formatCurrency } from '@/lib/utils'

/** Isian setoran pajak, sama untuk semua jenis pajak. */
export function taxPaymentSchema(remaining: number, period: string) {
  return z.object({
    payment_date: z.string().min(1, 'Tanggal wajib diisi.').refine((value) => value >= `${period}-01`, 'Tidak boleh sebelum bulan pajaknya.'),
    cash_bank_account_id: z.number({ message: 'Akun kas/bank wajib dipilih.' }),
    amount: z.number().positive('Isi jumlah lebih dari 0.').max(remaining + 0.004, `Maksimal ${formatCurrency(remaining)}.`),
    billing_code: z.string().regex(/^(\d{15})?$/, 'Kode billing terdiri dari 15 angka.'),
    ntpn: z.string().regex(/^([A-Za-z0-9]{16})?$/, 'NTPN terdiri dari 16 huruf dan angka.'),
    note: z.string().max(500, 'Maksimal 500 huruf.'),
  })
}
export type TaxPaymentFormValues = z.infer<ReturnType<typeof taxPaymentSchema>>
