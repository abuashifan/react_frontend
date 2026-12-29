import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, LogOut, MoreVertical, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCompanyStore } from '@/stores/useCompanyStore'
import { useToast } from '@/hooks/useToast'
import { closeDatabase, getUnsavedForms, logoutFromApp } from '@/lib/companySession'
import { authApi } from '../services/authApi'
import { companyApi } from '../services/companyApi'
import { CreateCompanyDialog } from '../components/CreateCompanyDialog'
import { DeleteCompanyDialog } from '../components/DeleteCompanyDialog'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { cn } from '@/lib/utils'
import { APP_NAME } from '@/lib/constants'
import type { Company, CompanyQuota } from '@/types/auth.types'
import { getApiErrorMessage } from '@/lib/apiError'

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days = Math.floor(diff / 86_400_000)

  if (mins < 60) return `${mins} menit lalu`
  if (hours < 24) return `${hours} jam lalu`
  if (days === 1) return 'Kemarin'
  return `${days} hari lalu`
}

/** Perusahaan yang tenant akuntansinya belum ada (hanya produk lain, mis. Kasir). */
function needsAccounting(company: Company): boolean {
  return Array.isArray(company.products) && !company.products.includes('accounting')
}

function sortByLastAccessed(companies: Company[]): Company[] {
  return [...companies].sort((a, b) => {
    if (!a.last_accessed_at) return 1
    if (!b.last_accessed_at) return -1
    return new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime()
  })
}

interface CompanyCardProps {
  company: Company
  onClick: () => void
  onDeleteClick: () => void
  isLoading: boolean
}

function CompanyCard({ company, onClick, onDeleteClick, isLoading }: CompanyCardProps) {
  const canDelete = company.is_owner === true

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        disabled={isLoading}
        className={cn(
          'bg-white border border-[#d9e2e5] rounded-lg p-5 [@media(max-height:620px)]:p-3',
          'cursor-pointer transition-all duration-150 text-left w-full',
          'hover:border-[#5c9ead] hover:shadow-md',
          'flex flex-col items-center text-center gap-3 [@media(max-height:620px)]:gap-2',
          'disabled:opacity-60 disabled:cursor-not-allowed',
        )}
      >
        <div className="w-12 h-12 [@media(max-height:620px)]:w-9 [@media(max-height:620px)]:h-9 rounded-lg bg-[#EFF9FB] flex items-center justify-center">
          <Building2 className="w-6 h-6 [@media(max-height:620px)]:w-5 [@media(max-height:620px)]:h-5 text-[#5c9ead]" />
        </div>
        <div>
          <p className="font-semibold text-[#24323a] text-sm leading-snug">{company.name}</p>
          {needsAccounting(company) && (
            <span className="mt-1 inline-block rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-medium text-[#92400e]">
              Baru memakai Kasir
            </span>
          )}
          <p className="text-[11px] text-[#64748b] mt-1">
            {company.last_accessed_at
              ? `Terakhir diakses ${formatTimeAgo(company.last_accessed_at)}`
              : 'Belum pernah diakses'}
          </p>
        </div>
      </button>

      {canDelete && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={isLoading}
              aria-label={`Menu ${company.name}`}
              className={cn(
                'absolute top-2 right-2 z-10 w-6 h-6 rounded-md flex items-center justify-center',
                'text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#64748b]',
                'outline-none focus-visible:ring-2 focus-visible:ring-[#5c9ead]/50',
                'disabled:opacity-50 disabled:cursor-not-allowed',
              )}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="z-[70] w-[180px] border border-[#d9e2e5] shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
          >
            <DropdownMenuItem
              onClick={onDeleteClick}
              className="text-[13px] gap-2 py-[7px] px-3 text-red-700 focus:text-red-700 hover:bg-[#f8fbfc]"
            >
              <Trash2 className="w-4 h-4" />
              Hapus Perusahaan
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

interface AddCompanyCardProps {
  onClick: () => void
  onBlocked: (reason: string) => void
  disabled: boolean
  quota: CompanyQuota
}

function AddCompanyCard({ onClick, onBlocked, disabled, quota }: AddCompanyCardProps) {
  const blocked = !quota.can_create
  const planLabel = quota.plan_name ?? 'Paket Anda'
  const blockedReason =
    `${planLabel} mencakup ${quota.limit} perusahaan dan Anda sudah memakai ${quota.used}. `
    + 'Hapus perusahaan yang tidak terpakai lewat menu ⋮ pada kartunya, atau hubungi admin untuk menambah kuota.'

  return (
    <button
      type="button"
      /*
       * Saat kuota habis tombol ini tetap BISA diklik, dan klik-nya menjelaskan
       * kenapa. Sebelumnya ia `disabled` dengan alasan yang hanya ditaruh di
       * atribut `title` — dan browser tidak pernah menampilkan tooltip pada
       * elemen disabled, karena elemen disabled tidak menerima event mouse.
       * Hasilnya user mengklik, tidak terjadi apa-apa, tanpa pesan apa pun.
       */
      onClick={blocked ? () => onBlocked(blockedReason) : onClick}
      disabled={disabled}
      aria-describedby={blocked ? 'add-company-blocked' : undefined}
      className={cn(
        'bg-white border border-dashed border-[#d9e2e5] rounded-lg p-5 [@media(max-height:620px)]:p-3',
        'cursor-pointer transition-all duration-150 text-left w-full',
        'hover:border-[#5c9ead] hover:shadow-md',
        'flex flex-col items-center text-center gap-3 [@media(max-height:620px)]:gap-2',
        'disabled:opacity-60 disabled:cursor-not-allowed',
        blocked && 'opacity-60',
      )}
    >
      <div className="w-12 h-12 [@media(max-height:620px)]:w-9 [@media(max-height:620px)]:h-9 rounded-lg bg-[#EFF9FB] flex items-center justify-center">
        <Plus className="w-6 h-6 [@media(max-height:620px)]:w-5 [@media(max-height:620px)]:h-5 text-[#5c9ead]" />
      </div>
      <div>
        <p className="font-semibold text-[#24323a] text-sm leading-snug">Tambah Perusahaan</p>
        <p
          id={blocked ? 'add-company-blocked' : undefined}
          className={cn('text-[11px] mt-1', blocked ? 'text-[#b91c1c]' : 'text-[#64748b]')}
        >
          {blocked ? `Kuota penuh — ${quota.used}/${quota.limit} terpakai` : 'Buat perusahaan baru'}
        </p>
      </div>
    </button>
  )
}

export function CompanyPickerPage() {
  const navigate = useNavigate()
  const { user, companies, activeCompanyId, setActiveCompany, setCompanies, setPermissions } =
    useAuthStore()
  const { setActiveCompany: setCompanyStore } = useCompanyStore()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [loadingId, setLoadingId] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null)
  // Perusahaan yang baru memakai Kasir dan akan diaktifkan akuntansinya.
  const [activatingCompany, setActivatingCompany] = useState<Company | null>(null)
  const [isActivating, setIsActivating] = useState(false)

  /**
   * Daftar perusahaan sekaligus kuotanya. `companies` di store diisi saat login
   * dan bisa basi; query ini menyegarkannya sekaligus memberi tahu apakah user
   * masih boleh menambah perusahaan. Backend tetap gerbang sebenarnya —
   * ini hanya supaya tombolnya tidak menjanjikan yang tidak bisa ditepati.
   */
  const companiesQuery = useQuery({
    queryKey: ['companies', 'picker'],
    queryFn: companyApi.list,
    staleTime: 30_000,
  })

  const quota = companiesQuery.data?.quota ?? {
    used: 0,
    limit: 0,
    can_create: true,
    plan_code: null,
    plan_name: null,
  }

  const sorted = sortByLastAccessed(companiesQuery.data?.data ?? companies)

  // Store dijaga tetap sinkron karena pengalih perusahaan di dalam aplikasi
  // membacanya dari sana, bukan dari query ini.
  const fetchedCompanies = companiesQuery.data?.data
  useEffect(() => {
    if (fetchedCompanies) setCompanies(fetchedCompanies)
  }, [fetchedCompanies, setCompanies])

  /**
   * Buka database sebuah perusahaan.
   *
   * Normalnya halaman ini hanya dicapai saat tidak ada database terbuka — menu
   * "Tutup Database" menutupnya lebih dulu. Tapi rutenya tetap bisa dibuka lewat
   * URL langsung sementara sebuah perusahaan masih terbuka, jadi perusahaan lama
   * ditutup di sini juga: penjaga form belum tersimpan berlaku sama, dan
   * `closeDatabase()` yang membersihkan cache serta tab.
   */
  async function handleSelectCompany(company: Company) {
    if (needsAccounting(company)) {
      if (company.is_owner) {
        setActivatingCompany(company)
      } else {
        toast.error('Finlite Accounting belum diaktifkan untuk perusahaan ini. Minta pemilik mengaktifkannya.')
      }
      return
    }

    if (activeCompanyId !== null && activeCompanyId !== company.id) {
      const unsaved = getUnsavedForms()
      if (unsaved.length > 0) {
        toast.error(
          `Simpan atau tutup dulu ${unsaved.length} form yang belum tersimpan sebelum berpindah perusahaan.`,
        )
        return
      }
      closeDatabase()
    }

    setLoadingId(company.id)
    try {
      const selectResponse = await companyApi.select(company.id)
      const activeCompany = selectResponse.data.active_company

      setActiveCompany(activeCompany.id)
      setCompanyStore(activeCompany)

      const permissionsResponse = await authApi.permissions()
      setPermissions(permissionsResponse.data.permissions, permissionsResponse.data.plan_features)

      navigate('/', { replace: true })
    } catch (selectError) {
      toast.error(getApiErrorMessage(selectError, 'Gagal memilih perusahaan. Coba lagi.'))
      setLoadingId(null)
    }
  }

  /**
   * Perusahaan baru langsung dibuka, sama seperti user mengkliknya sendiri.
   * Daftar perusahaan disegarkan lebih dulu karena `companies` di store hanya
   * diisi saat login — tanpa itu kartu perusahaan baru hilang begitu user
   * kembali ke halaman ini.
   */
  async function handleCompanyCreated(company: Company) {
    try {
      const listResponse = await companyApi.list()
      setCompanies(listResponse.data)
      queryClient.setQueryData(['companies', 'picker'], listResponse)
    } catch {
      // Daftar gagal disegarkan bukan alasan menahan user: perusahaan sudah
      // terbentuk dan tetap bisa dibuka di bawah.
    }

    await handleSelectCompany(company)
  }

  async function handleActivateAccounting() {
    if (!activatingCompany) return
    setIsActivating(true)
    try {
      const response = await companyApi.activateProduct(activatingCompany.id, 'accounting')
      queryClient.invalidateQueries({ queryKey: ['companies', 'picker'] })
      setActivatingCompany(null)
      toast.success('Finlite Accounting diaktifkan.')
      await handleSelectCompany(response.data)
    } catch (activateError) {
      toast.error(getApiErrorMessage(activateError, 'Gagal mengaktifkan Finlite Accounting.'))
    } finally {
      setIsActivating(false)
    }
  }

  async function handleLogout() {
    await logoutFromApp()
    navigate('/login', { replace: true })
  }

  /**
   * Perusahaan yang baru dihapus dibuang dari store dan cache query. Kalau
   * itu perusahaan yang sedang terbuka (dicapai lewat URL langsung, lihat
   * catatan di `handleSelectCompany`), database-nya ditutup juga supaya
   * tidak ada state basi yang menunjuk ke perusahaan yang sudah tidak ada.
   */
  function handleCompanyDeleted(companyId: number) {
    setDeletingCompany(null)
    toast.success('Perusahaan berhasil dihapus.')

    if (activeCompanyId === companyId) {
      closeDatabase()
    }

    const remaining = (companiesQuery.data?.data ?? companies).filter((c) => c.id !== companyId)
    setCompanies(remaining)
    queryClient.invalidateQueries({ queryKey: ['companies', 'picker'] })
  }

  return (
    <div className="min-h-dvh bg-[#EFEFED] flex flex-col">
      <header className="bg-[#326273] px-6 py-4 [@media(max-height:620px)]:py-2 flex items-center gap-3 flex-shrink-0">
        <div className="w-6 h-6 rounded-[6px] bg-[#5c9ead] flex items-center justify-center flex-shrink-0">
          <div className="w-[9px] h-[9px] rounded-[2px] bg-white/90" />
        </div>
        <span className="text-white font-semibold text-sm">{APP_NAME}</span>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center p-6 [@media(max-height:620px)]:p-4 [@media(max-height:620px)]:justify-start [@media(max-height:620px)]:pt-6">
        <div className="w-full max-w-2xl">
          <div className="mb-8 [@media(max-height:620px)]:mb-4 text-center">
            <h1 className="text-xl [@media(max-height:620px)]:text-base font-semibold text-[#24323a] mb-1">
              Pilih Perusahaan
            </h1>
            <p className="text-[13px] text-[#64748b]">
              Masuk sebagai: <span className="font-medium text-[#24323a]">{user?.email}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 [@media(max-height:620px)]:gap-2 mb-8 [@media(max-height:620px)]:mb-4 [@media(max-height:620px)]:max-h-[260px] [@media(max-height:620px)]:overflow-y-auto">
            {sorted.map((company) => (
              <CompanyCard
                key={company.id}
                company={company}
                onClick={() => handleSelectCompany(company)}
                onDeleteClick={() => setDeletingCompany(company)}
                isLoading={loadingId !== null}
              />
            ))}
            <AddCompanyCard
              onClick={() => setCreateOpen(true)}
              onBlocked={(reason) => toast.error(reason)}
              disabled={loadingId !== null}
              quota={quota}
            />
          </div>

          <div className="flex justify-center">
            <Button
              variant="outline"
              onClick={handleLogout}
              className="gap-2 text-[13px] text-[#64748b] border-[#d9e2e5]"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      <CreateCompanyDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={handleCompanyCreated}
      />

      <ConfirmDialog
        isOpen={activatingCompany !== null}
        onClose={() => setActivatingCompany(null)}
        onConfirm={() => void handleActivateAccounting()}
        title="Aktifkan Finlite Accounting"
        description={`${activatingCompany?.name ?? ''} baru memakai Finlite Kasir. Aktifkan pembukuan untuk perusahaan ini? Data kasir tidak berubah.`}
        confirmLabel="Aktifkan"
        loadingLabel="Menyiapkan..."
        isLoading={isActivating}
      />

      <DeleteCompanyDialog
        company={deletingCompany}
        onClose={() => setDeletingCompany(null)}
        onDeleted={handleCompanyDeleted}
      />
    </div>
  )
}
