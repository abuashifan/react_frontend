/** Segmen tipe kontak untuk UI (filter & form). Bukan nilai mentah `contact_type` backend —
 * backend membedakan customer/supplier lewat flag `is_customer`/`is_supplier`, bukan enum tunggal. */
export type KontakType = 'customer' | 'supplier' | 'both'

export interface Kontak {
  id: number
  contact_code: string | null
  name: string
  contact_type: string
  phone: string | null
  email: string | null
  address: string | null
  tax_number: string | null
  /** Jenis nomor di `tax_number`. */
  tax_id_type: 'npwp' | 'nik' | null
  /** Sertifikat jasa konstruksi, menentukan tarif PPh 4(2). null = bukan jasa konstruksi. */
  construction_certificate: 'none' | 'small' | 'medium_large' | null
  /** Isian awal dokumen baru: harga dengan kontak ini sudah termasuk PPN. */
  price_includes_tax: boolean
  payment_term_id: number | null
  payment_term?: { id: number; name: string; days: number }
  is_customer: boolean
  is_supplier: boolean
  is_employee: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface KontakListParams {
  page: number
  per_page: 25 | 50 | 100
  search?: string
  is_customer?: boolean
  is_supplier?: boolean
  is_active?: boolean
}

export interface CreateKontakPayload {
  contact_code?: string
  name: string
  contact_type?: 'customer' | 'supplier'
  is_customer?: boolean
  is_supplier?: boolean
  phone?: string
  email?: string
  address?: string
  tax_number?: string
  tax_id_type?: Kontak['tax_id_type']
  construction_certificate?: Kontak['construction_certificate']
  price_includes_tax?: boolean
  payment_term_id?: number | null
}

export type UpdateKontakPayload = Partial<CreateKontakPayload>
