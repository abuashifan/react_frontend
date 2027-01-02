import { z } from 'zod'

const optionalNumber = z.preprocess(
  (value) => (value === '' || value === undefined || Number.isNaN(value) ? null : value),
  z.coerce.number().nullable().optional(),
)

const requiredNumber = (message: string) =>
  z.preprocess(
    (value) => (value === '' || value === undefined || Number.isNaN(value) ? undefined : value),
    z.coerce.number({ message }).min(1, message),
  )

/** Sama dengan `FixedAsset::MAX_USEFUL_LIFE_YEARS` di backend. */
const MAX_USEFUL_LIFE_YEARS = 50
const USEFUL_LIFE_MESSAGE = `Umur harus angka bulat 1 sampai ${MAX_USEFUL_LIFE_YEARS} tahun`

// `null` harus tetap `null`: `Number(null)` menjadi 0 dan ditolak, padahal artinya "ikut default kategori".
const usefulLife = z.preprocess(
  (value) => (value === '' || value === null || value === undefined || Number.isNaN(value) ? null : Number(value)),
  z.number({ message: USEFUL_LIFE_MESSAGE })
    .int(USEFUL_LIFE_MESSAGE)
    .min(1, USEFUL_LIFE_MESSAGE)
    .max(MAX_USEFUL_LIFE_YEARS, USEFUL_LIFE_MESSAGE)
    .nullable()
    .optional(),
)

export const fixedAssetSchema = z.object({
  name: z.string().min(1, 'Nama aset wajib diisi'),
  description: z.string().nullable().optional(),
  fixed_asset_category_id: requiredNumber('Kategori wajib dipilih'),
  acquisition_date: z.string().min(1, 'Tanggal perolehan wajib diisi'),
  acquisition_cost: z.coerce.number().min(0, 'Nilai perolehan tidak boleh negatif'),
  service_start_date: z.string().nullable().optional(),
  useful_life_years: usefulLife,
  quantity: optionalNumber,
  salvage_value: optionalNumber,
  accumulated_depreciation: optionalNumber,
  department_id: optionalNumber,
  project_id: optionalNumber,
  source_type: z.string().nullable().optional(),
  source_id: optionalNumber,
  source_line_id: optionalNumber,
}).superRefine((values, ctx) => {
  if (values.quantity !== null && values.quantity !== undefined && values.quantity <= 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['quantity'], message: 'Qty harus lebih besar dari 0' })
  }

  if (values.service_start_date && values.acquisition_date && values.service_start_date < values.acquisition_date) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['service_start_date'], message: 'Tanggal mulai pakai tidak boleh sebelum tanggal perolehan' })
  }

  if (values.salvage_value !== null && values.salvage_value !== undefined && values.salvage_value > values.acquisition_cost) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['salvage_value'], message: 'Nilai residu tidak boleh melebihi nilai perolehan' })
  }

  // Cermin aturan backend (FixedAssetService::assetPayload). Tanpa ini nilai
  // buku bisa negatif, dan itu baru ketahuan saat neraca saldo awal dihitung.
  const accumulated = values.accumulated_depreciation
  if (accumulated !== null && accumulated !== undefined) {
    const basis = values.acquisition_cost - (values.salvage_value ?? 0)
    if (accumulated > basis) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['accumulated_depreciation'],
        message: 'Akumulasi penyusutan tidak boleh melebihi nilai perolehan dikurangi nilai residu',
      })
    }
  }
})

export const fixedAssetCategorySchema = z.object({
  code: z.string().min(1, 'Kode wajib diisi'),
  name: z.string().min(1, 'Nama kategori wajib diisi'),
  asset_class: z.enum(['tangible', 'intangible']),
  depreciation_type: z.enum(['depreciation', 'amortization', 'none', 'impairment_only']),
  default_useful_life_years: usefulLife,
  asset_account_id: optionalNumber,
  accumulated_depreciation_account_id: optionalNumber,
  depreciation_expense_account_id: optionalNumber,
  clearing_account_id: optionalNumber,
  disposal_gain_account_id: optionalNumber,
  disposal_loss_account_id: optionalNumber,
  is_active: z.boolean().optional(),
})

export const capitalizeFixedAssetSchema = z.object({
  capitalization_date: z.string().min(1, 'Tanggal kapitalisasi wajib diisi'),
  /** '' = belum dipilih, 'none' = tanpa faktur, selain itu id baris Faktur Pembelian. */
  purchase: z.string().min(1, 'Pilih asal pembelian aset ini'),
  vendor_id: optionalNumber,
})

export const disposeFixedAssetSchema = z.object({
  disposal_date: z.string().min(1, 'Tanggal pelepasan wajib diisi'),
  disposal_type: z.enum(['sale', 'write_off', 'scrap', 'lost']),
  disposed_quantity: z.coerce.number().positive('Qty pelepasan harus lebih besar dari 0'),
  proceeds_amount: optionalNumber,
  cash_bank_account_id: optionalNumber,
  receivable_account_id: optionalNumber,
}).superRefine((values, ctx) => {
  const hasProceeds = (values.proceeds_amount ?? 0) > 0
  const hasCashBank = values.cash_bank_account_id !== null && values.cash_bank_account_id !== undefined
  const hasReceivable = values.receivable_account_id !== null && values.receivable_account_id !== undefined

  if (hasProceeds && hasCashBank === hasReceivable) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cash_bank_account_id'], message: 'Pilih tepat satu akun penerimaan jika proceeds diisi' })
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['receivable_account_id'], message: 'Pilih tepat satu akun penerimaan jika proceeds diisi' })
  }

  if (!hasProceeds && (hasCashBank || hasReceivable)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['proceeds_amount'], message: 'Akun penerimaan hanya boleh diisi jika proceeds ada' })
  }
})

export type FixedAssetFormValues = z.infer<typeof fixedAssetSchema>
export type FixedAssetCategoryFormValues = z.infer<typeof fixedAssetCategorySchema>
export type CapitalizeFixedAssetFormValues = z.infer<typeof capitalizeFixedAssetSchema>
export type DisposeFixedAssetFormValues = z.infer<typeof disposeFixedAssetSchema>
