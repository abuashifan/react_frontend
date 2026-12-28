import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useWatch,
  type Control,
  type FieldValues,
  type UseFormGetValues,
  type UseFormReset,
} from 'react-hook-form'
import { useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/useAuthStore'
import { forgetFormDraftPath, rememberFormDraftPath } from '@/lib/formDraftStorage'
import { useEditLock } from '@/hooks/useEditLock'
import { useUnsavedFormTracker } from '@/hooks/useUnsavedFormTracker'

interface StoredFormDraft<TFormValues extends FieldValues, TExtra> {
  version: number
  savedAt: string
  /** `updated_at` dokumen di server saat draft ditulis; kosong untuk form baru. */
  documentVersion?: string | null
  values: TFormValues
  extra?: TExtra
}

interface UsePersistentFormDraftOptions<TFormValues extends FieldValues, TExtra> {
  draftKey: string
  control: Control<TFormValues>
  getValues: UseFormGetValues<TFormValues>
  reset: UseFormReset<TFormValues>
  extra?: TExtra
  onRestoreExtra?: (extra: TExtra) => void
  enabled?: boolean
  autoRestore?: boolean
  debounceMs?: number
  version?: number
}

interface PersistentFormDraftControls {
  hasDraft: boolean
  isRestored: boolean
  storageKey: string
  restoreDraft: () => boolean
  clearDraft: () => void
  discardDraft: () => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readDraft<TFormValues extends FieldValues, TExtra>(
  storageKey: string,
  version: number,
): StoredFormDraft<TFormValues, TExtra> | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return null

    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed) || parsed.version !== version || !isRecord(parsed.values)) {
      return null
    }

    return parsed as unknown as StoredFormDraft<TFormValues, TExtra>
  } catch {
    return null
  }
}

export function usePersistentFormDraft<TFormValues extends FieldValues, TExtra = unknown>({
  draftKey,
  control,
  getValues,
  reset,
  extra,
  onRestoreExtra,
  enabled: isFormEditable = true,
  autoRestore = true,
  debounceMs = 600,
  version = 1,
}: UsePersistentFormDraftOptions<TFormValues, TExtra>): PersistentFormDraftControls {
  const activeCompanyId = useAuthStore((state) => state.activeCompanyId)
  const { lockedBy, isChecking, documentVersion } = useEditLock()
  const enabled = isFormEditable && !lockedBy && !isChecking
  const { pathname } = useLocation()
  const watchedValues = useWatch({ control }) as TFormValues
  const isRestoringRef = useRef(false)
  const restoredKeyRef = useRef<string | null>(null)

  // Dipasang di sini karena 26 dari 28 halaman form sudah memakai hook ini —
  // satu titik untuk melaporkan "ada isian belum tersimpan" ke aksi Tutup
  // Database / Keluar. Dua halaman sisanya memanggil `useUnsavedFormTracker`
  // langsung.
  useUnsavedFormTracker({ control, enabled })

  const storageKey = useMemo(
    () =>
      [
        'seaside-erp',
        'form-draft',
        `v${version}`,
        `company-${activeCompanyId ?? 'none'}`,
        draftKey,
      ].join(':'),
    [activeCompanyId, draftKey, version],
  )

  const [hasDraft, setHasDraft] = useState(() => readDraft<TFormValues, TExtra>(storageKey, version) !== null)
  const [isRestored, setIsRestored] = useState(false)

  const clearDraft = useCallback(() => {
    if (typeof window === 'undefined') return
    window.localStorage.removeItem(storageKey)
    forgetFormDraftPath(pathname)
    setHasDraft(false)
    setIsRestored(false)
  }, [pathname, storageKey])

  const restoreDraft = useCallback(() => {
    if (!enabled) return false

    const draft = readDraft<TFormValues, TExtra>(storageKey, version)
    if (!draft) {
      setHasDraft(false)
      return false
    }

    // Dokumennya sudah diubah (mis. oleh pengguna lain) sejak draft ini ditulis:
    // memulihkannya akan menimpa perubahan itu dengan isi lama.
    if (draft.documentVersion && documentVersion && draft.documentVersion !== documentVersion) {
      clearDraft()
      return false
    }

    isRestoringRef.current = true
    reset(draft.values)
    if (draft.extra !== undefined) {
      onRestoreExtra?.(draft.extra)
    }
    setHasDraft(true)
    setIsRestored(true)

    window.setTimeout(() => {
      isRestoringRef.current = false
    }, 0)
    return true
  }, [clearDraft, documentVersion, enabled, onRestoreExtra, reset, storageKey, version])

  const discardDraft = useCallback(() => {
    clearDraft()
  }, [clearDraft])

  useEffect(() => {
    if (!enabled || !autoRestore || restoredKeyRef.current === storageKey) return
    // Halaman mengisi baris dokumen dari server lewat timer 0 ms miliknya. Draft
    // harus dipulihkan SESUDAH itu; kalau tidak, perubahan baris yang diketik
    // sebelum berpindah tab tertimpa isi server.
    const timer = window.setTimeout(() => {
      restoredKeyRef.current = storageKey
      restoreDraft()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [autoRestore, enabled, restoreDraft, storageKey])

  useEffect(() => {
    if (!enabled || isRestoringRef.current || typeof window === 'undefined') return

    const timer = window.setTimeout(() => {
      const draft: StoredFormDraft<TFormValues, TExtra> = {
        version,
        savedAt: new Date().toISOString(),
        documentVersion,
        values: getValues(),
      }

      if (extra !== undefined) {
        draft.extra = extra
      }

      try {
        window.localStorage.setItem(storageKey, JSON.stringify(draft))
        // Catat pemilik draft supaya bisa dibuang saat tab rute ini ditutup.
        rememberFormDraftPath(pathname, storageKey)
        setHasDraft(true)
      } catch {
        setHasDraft(false)
      }
    }, debounceMs)

    return () => window.clearTimeout(timer)
  }, [debounceMs, documentVersion, enabled, extra, getValues, pathname, storageKey, version, watchedValues])

  return {
    hasDraft,
    isRestored,
    storageKey,
    restoreDraft,
    clearDraft,
    discardDraft,
  }
}
