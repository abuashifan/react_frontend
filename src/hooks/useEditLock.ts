import { createContext, useContext } from 'react'

export interface EditLockState {
  /** Pemegang kunci bila formulir ini sedang dibuka orang lain; `null` = boleh diedit. */
  lockedBy: { name: string; is_self: boolean } | null
  /** Jawaban server pertama belum tiba. */
  isChecking: boolean
  /** Versi dokumen di server, untuk mengenali draft lokal yang sudah basi. */
  documentVersion: string | null
}

/** Nilai untuk form baru dan halaman tanpa kunci. */
export const NO_EDIT_LOCK: EditLockState = { lockedBy: null, isChecking: false, documentVersion: null }

export const EditLockContext = createContext<EditLockState>(NO_EDIT_LOCK)

/** Status kunci formulir pada halaman ini, disediakan `EditLockGate`. */
export function useEditLock(): EditLockState {
  return useContext(EditLockContext)
}
