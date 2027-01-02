export type CoaType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'

export interface Coa {
  id: number
  account_code: string
  account_name: string
  account_type: CoaType
  parent_account_id: number | null
  parent?: { id: number; account_code: string; account_name: string }
  description: string | null
  normal_balance?: 'debit' | 'credit' | null
  is_cash_bank?: boolean
  /** Akun utang usaha atau piutang usaha: setiap barisnya wajib punya pemasok atau pelanggan. */
  subsidiary_type?: 'payable' | 'receivable' | null
  is_active: boolean
  /**
   * Kedalaman baris dalam pohon akun, 0 untuk akun tanpa induk.
   *
   * Dihitung server lewat recursive CTE dan HANYA dikirim pada daftar mode
   * hierarkis — saat pencarian atau sort kolom aktif, daftarnya rata dan field
   * ini tidak ada. Dipakai untuk indentasi, dan sengaja per baris supaya
   * indentasinya tetap benar walau induknya berada di halaman lain.
   */
  depth?: number
  created_at: string
  updated_at: string
}

export interface CoaListParams {
  page?: number
  per_page?: 25 | 50 | 100
  search?: string
  /**
   * Filter kolom terpisah untuk dialog pemilih akun. Berbeda dengan `search`
   * yang mencocokkan kode ATAU nama, keduanya di-AND-kan di server.
   */
  account_code?: string
  account_name?: string
  account_type?: CoaType
  is_active?: boolean
  is_cash_bank?: boolean
  /**
   * Sembunyikan akun induk (yang punya akun anak) -- akun induk hanya
   * merangkum saldo di laporan dan tidak boleh dipakai transaksi. Dipakai
   * semua pemilih akun transaksi; hanya dimatikan eksplisit untuk pemilih
   * "Akun Induk" di CoaFormPage.
   */
  postable_only?: boolean
}

export interface CreateCoaPayload {
  account_code: string
  account_name: string
  account_type: CoaType
  parent_account_id?: number | null
  description?: string
  normal_balance?: 'debit' | 'credit'
  is_cash_bank?: boolean
  subsidiary_type?: 'payable' | 'receivable' | null
}

export type UpdateCoaPayload = Partial<CreateCoaPayload>
