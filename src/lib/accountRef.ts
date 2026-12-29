export type AccountRef = { id: number; code: string; name: string }
type RawAccountRef = { id: number; code?: string; name?: string; account_code?: string; account_name?: string } | null | undefined

/**
 * Backend mengirim akun COA dengan `account_code`/`account_name`, sedangkan form dan
 * cetakan membaca `code`/`name`. Tanpa penyesuaian ini dokumen tersimpan menampilkan
 * "#id" (atau "-" di hasil cetak) walau akunnya sudah terisi.
 */
export function accountRef(raw: RawAccountRef): AccountRef | undefined {
  if (!raw) return undefined
  return { id: raw.id, code: raw.code ?? raw.account_code ?? '', name: raw.name ?? raw.account_name ?? '' }
}
