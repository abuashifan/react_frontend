import { Fragment, useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueries, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { EditLockContext, NO_EDIT_LOCK, type EditLockState } from '@/hooks/useEditLock'
import { useToast } from '@/hooks/useToast'
import { clearFormDraftForPath } from '@/lib/formDraftStorage'
import {
  editLockKey,
  editLockTarget,
  forgetEditLock,
  getEditLockRecord,
  isEditLockOpen,
  markEditLockOpen,
  setEditLockRecord,
  type EditLockRecord,
  type EditLockTarget,
} from '@/lib/editLocks'
import { editLockApi, releaseAllEditLocks } from '@/services/editLockApi'
import { useTabStore } from '@/stores/useTabStore'

const QUERY_ROOT = 'edit-lock'
/** Kunci di server berlaku 150 detik. */
const HOLDER_INTERVAL_MS = 30_000
/** Yang menunggu ingin segera tahu begitu formulirnya ditutup. */
const WAITING_INTERVAL_MS = 10_000

function isDocumentQuery(queryKey: readonly unknown[], id: number): boolean {
  return queryKey[0] !== QUERY_ROOT && queryKey.some((part) => part === id || part === String(id))
}

async function checkLock(target: EditLockTarget, client: QueryClient): Promise<EditLockRecord> {
  const key = editLockKey(target)
  const previous = getEditLockRecord(key)
  const requestedAt = Date.now()

  try {
    const { data } = await editLockApi.acquire(target, previous?.token ?? null, !previous)

    // Tabnya ditutup selagi permintaan ini berjalan: jangan tinggalkan kunci.
    if (!isEditLockOpen(key)) {
      if (data.token) void editLockApi.release(key, data.token)
      return { ...data, epoch: 0 }
    }

    if (!previous) {
      // Dokumen mungkin masih tersimpan di cache dari kunjungan sebelumnya dan sudah
      // diubah orang lain sejak itu; yang boleh diedit harus isi yang terbaru.
      await client.refetchQueries(
        {
          type: 'active',
          predicate: (query) =>
            isDocumentQuery(query.queryKey, target.id) &&
            query.state.data !== undefined &&
            query.state.dataUpdatedAt < requestedAt,
        },
        { cancelRefetch: false },
      )
    }

    const versionChanged = !!previous && previous.version !== data.version
    // Selama kunci terus dipegang, perubahan versi berasal dari pengguna ini
    // sendiri; memuat ulang formulir di situ justru membuang ketikannya.
    const mustReload = !!previous && (data.held
      ? !!previous.holder || (previous.token !== data.token && versionChanged)
      : !!previous.holder && versionChanged)
    if (mustReload) {
      // Sebelum epoch naik: halaman yang di-mount ulang tidak boleh membaca sisa isi lama.
      clearFormDraftForPath(target.path)
      client.removeQueries({ predicate: (query) => isDocumentQuery(query.queryKey, target.id) })
    }
    const record: EditLockRecord = { ...data, epoch: (previous?.epoch ?? 0) + (mustReload ? 1 : 0) }
    setEditLockRecord(key, record)
    return record
  } catch {
    // Server tidak menjawab: jangan menghalangi pengguna. Server tetap memeriksa
    // kuncinya saat menyimpan.
    return previous ?? { held: false, token: null, version: null, holder: null, epoch: 0 }
  }
}

/**
 * Memegang kunci untuk setiap formulir yang tabnya terbuka, dan memberi tahu
 * halaman yang tampil apakah ia boleh diedit.
 *
 * Dipasang di AppShell, bukan di tiap halaman: berpindah tab meng-unmount
 * halaman formulir padahal formulirnya masih terbuka, jadi kunci harus mengikuti
 * tab, bukan komponen halaman.
 */
export function EditLockGate({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const secondaryTabs = useTabStore((state) => state.secondaryTabs)

  const tabPaths = Object.values(secondaryTabs)
    .flat()
    .filter((tab) => tab.type === 'form')
    .map((tab) => tab.path)
  const pathList = [...new Set([...tabPaths, pathname])].sort().join('\n')
  const targets = useMemo(() => {
    const byKey = new Map<string, EditLockTarget>()
    pathList.split('\n').forEach((path) => {
      const target = editLockTarget(path)
      if (target) byKey.set(editLockKey(target), target)
    })
    return [...byKey.values()]
  }, [pathList])

  const results = useQueries({
    queries: targets.map((target) => ({
      queryKey: [QUERY_ROOT, target.resource, target.id],
      queryFn: ({ client }: { client: QueryClient }) => {
        markEditLockOpen(editLockKey(target))
        return checkLock(target, client)
      },
      refetchInterval: ({ state }: { state: { data?: EditLockRecord } }) =>
        state.data?.holder ? WAITING_INTERVAL_MS : HOLDER_INTERVAL_MS,
      refetchIntervalInBackground: true,
      refetchOnWindowFocus: 'always' as const,
      staleTime: Infinity,
      retry: false,
    })),
  })

  // Tab ditutup → lepas kuncinya supaya pengguna lain bisa langsung mengedit.
  const openKeysRef = useRef<Map<string, EditLockTarget>>(new Map())
  useEffect(() => {
    const next = new Map(targets.map((target) => [editLockKey(target), target]))
    openKeysRef.current.forEach((target, key) => {
      if (next.has(key)) return
      const token = forgetEditLock(key)
      if (token) void editLockApi.release(key, token)
      queryClient.removeQueries({ queryKey: [QUERY_ROOT, target.resource, target.id] })
    })
    openKeysRef.current = next
  }, [queryClient, targets])

  useEffect(() => {
    const onPageHide = () => void releaseAllEditLocks({ forget: false })
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [])

  // Simpan/posting mengubah versi dokumen; perbarui segera supaya draft yang
  // ditulis sesudahnya tidak dianggap basi.
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type === 'updated' && event.action.type === 'success') {
          void queryClient.invalidateQueries({ queryKey: [QUERY_ROOT] })
        }
      }),
    [queryClient],
  )

  const current = editLockTarget(pathname)
  const currentIndex = current ? targets.findIndex((target) => editLockKey(target) === editLockKey(current)) : -1
  const result = currentIndex >= 0 ? results[currentIndex] : undefined
  const lock = result?.data
  const isChecking = !!result?.isPending && result.fetchStatus === 'fetching'
  const epoch = lock?.epoch ?? 0

  const isDocumentPage = current !== null
  const holder = lock?.holder ?? null
  const documentVersion = lock?.version ?? null
  const state = useMemo<EditLockState>(
    () => (isDocumentPage ? { lockedBy: holder, isChecking, documentVersion } : NO_EDIT_LOCK),
    [documentVersion, holder, isChecking, isDocumentPage],
  )

  // Kunci baru didapat setelah menunggu orang lain: beri tahu bahwa isinya berganti.
  const currentKey = current ? editLockKey(current) : null
  const wasLockedRef = useRef<string | null>(null)
  const isLocked = holder !== null
  const isHeld = !!lock?.held
  useEffect(() => {
    if (isLocked) wasLockedRef.current = currentKey
    else if (isHeld && wasLockedRef.current === currentKey) {
      wasLockedRef.current = null
      toast.info('Formulir ini sekarang bisa Anda edit. Isinya sudah dimuat ulang.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `toast` objek baru tiap render.
  }, [currentKey, isHeld, isLocked])

  return (
    <EditLockContext.Provider value={state}>
      <Fragment key={current ? `${editLockKey(current)}:${epoch}` : 'page'}>{children}</Fragment>
    </EditLockContext.Provider>
  )
}
