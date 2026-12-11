import { z } from 'zod'

/** Pelanggan dan dokumen sumber ditentukan oleh dokumen asal retur, bukan diisi di form. */
export const salesReturnSchema = z.object({
  date: z.string().min(1, 'Tanggal wajib diisi'),
  notes: z.string().nullable().optional(),
})

export type SalesReturnFormValues = z.infer<typeof salesReturnSchema>
