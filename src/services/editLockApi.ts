import { http } from '@/services/http'
import { useAuthStore } from '@/stores/useAuthStore'
import { forgetAllEditLocks, heldEditLocks } from '@/lib/editLocks'
import type { EditLockRecord, EditLockTarget } from '@/lib/editLocks'
import type { ApiResponse } from '@/types/api.types'

// Di `services/` bersama, bukan di satu modul: dipakai semua modul lewat AppShell.

export const editLockApi = {
  /** Ambil atau perpanjang kunci. `opening` = formulir baru saja dibuka di browser ini. */
  acquire: (target: EditLockTarget, token: string | null, opening: boolean) =>
    http.post<unknown, ApiResponse<Omit<EditLockRecord, 'epoch'>>>('/edit-locks', {
      resource: target.resource,
      document_id: target.id,
      token,
      opening,
    }),

  /**
   * Lepas kunci. Memakai `fetch` dengan `keepalive` karena axios (XHR) dibatalkan
   * browser saat halaman ditutup. Kegagalan diabaikan: kunci yang tidak terlepas
   * berakhir sendiri di server dalam beberapa menit.
   */
  release: async (key: string, token: string): Promise<void> => {
    const { token: authToken, activeCompanyId } = useAuthStore.getState()
    if (!authToken || !activeCompanyId) return
    const separator = key.lastIndexOf('/')
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/edit-locks/release`, {
        method: 'POST',
        keepalive: true,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-Company-ID': String(activeCompanyId),
        },
        body: JSON.stringify({ resource: key.slice(0, separator), document_id: Number(key.slice(separator + 1)), token }),
      })
    } catch {
      // Lihat catatan di atas.
    }
  },
}

/** Lepas semua kunci milik browser ini, mis. sebelum keluar atau tutup database. */
export async function releaseAllEditLocks({ forget = true } = {}): Promise<void> {
  const held = heldEditLocks()
  if (forget) forgetAllEditLocks()
  await Promise.all(held.map(({ key, token }) => editLockApi.release(key, token)))
}
