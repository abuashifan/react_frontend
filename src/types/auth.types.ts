export interface User {
  id: number
  name: string
  email: string
  avatar?: string
  permissions?: string[]
}

export interface CompanySettings {
  auto_post: boolean
  require_approval: boolean
  currency: string
  timezone: string
  session_timeout_minutes: number
}

export interface Company {
  id: number
  name: string
  code?: string | null
  legal_name?: string | null
  slug?: string | null
  status?: string
  user_role?: string | null
  /** Pemilik perusahaan (selalu Akses penuh); satu-satunya yang boleh menghapus perusahaan. */
  is_owner?: boolean
  tenant_database?: Record<string, unknown> | null
  /** Produk ekosistem yang aktif (`accounting`, `pos`). Tanpa `accounting` = toko yang baru memakai kasir. */
  products?: string[]
  logo?: string
  last_accessed_at: string | null
  settings: CompanySettings
}

export interface LoginPayload {
  email: string
  password: string
  remember_me?: boolean
}

export interface LoginResponse {
  token: string
  token_type?: string
  user: User
  subscription: SubscriptionSummary | null
}

export interface PermissionsResponse {
  role: string | null
  permission_mode: string
  permissions: string[]
  /** Fitur paket dan add-on perusahaan, mis. `tax_income`. */
  plan_features: string[]
}

/**
 * Fase 3 (skema tier) — ringkasan langganan untuk spanduk peringatan.
 * `null` di respons berarti client belum pernah berlangganan sama sekali
 * (BUKAN kedaluwarsa) — staf yang bukan pemilik langganan juga selalu `null`.
 */
export interface SubscriptionSummary {
  state: 'active' | 'grace' | 'expired' | 'cancelled'
  ends_at: string | null
  /** Negatif kalau sudah lewat `ends_at` (termasuk masa tenggang). */
  days_remaining: number | null
  renewal_url: string | null
}

export interface BackendCompany {
  id: number
  name: string
  code?: string | null
  legal_name?: string | null
  slug?: string | null
  status?: string
  user_role?: string | null
  /** Pemilik perusahaan (selalu Akses penuh); satu-satunya yang boleh menghapus perusahaan. */
  is_owner?: boolean
  tenant_database?: Record<string, unknown> | null
  products?: string[]
  logo?: string
  last_accessed_at?: string | null
  settings?: Partial<CompanySettings> | null
}

export interface SelectCompanyResponse {
  active_company: BackendCompany
}

export interface CreateCompanyPayload {
  name: string
}

export interface CompanyQuota {
  used: number
  limit: number
  can_create: boolean
  plan_code: string | null
  plan_name: string | null
}
