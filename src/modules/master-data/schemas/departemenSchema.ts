import { z } from 'zod'

export const departemenSchema = z.object({
  code: z.string().trim().min(1, 'Kode departemen wajib diisi').max(50, 'Maksimal 50 karakter'),
  name: z.string().min(1, 'Nama departemen wajib diisi'),
})

export type DepartemenFormValues = z.infer<typeof departemenSchema>
