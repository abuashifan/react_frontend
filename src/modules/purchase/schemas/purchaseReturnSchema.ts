import { z } from 'zod'

/** Pemasok dan dokumen sumber ditentukan oleh dokumen asal retur, bukan diisi di form. */
export const purchaseReturnSchema = z.object({
  date: z.string().min(1, 'Tanggal wajib diisi'),
  notes: z.string().optional(),
})

export type PurchaseReturnFormValues = z.infer<typeof purchaseReturnSchema>
