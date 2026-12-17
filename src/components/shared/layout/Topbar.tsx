import { useState } from 'react'
import { DatabaseBackup, LogOut, SlidersHorizontal, User } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCompanyStore } from '@/stores/useCompanyStore'
import { useTabStore } from '@/stores/useTabStore'
import type { ModuleKey } from '@/stores/useTabStore'
import { MODULE_MAP, TOP_MODULES, isModuleVisible } from '@/router/moduleConfig'
import { MODULE_ICONS } from '@/router/moduleIcons'
import { usePermission } from '@/hooks/usePermission'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { useCompanySession } from '@/hooks/useCompanySession'
import { UnsavedFormsDialog } from '@/components/shared/feedback/UnsavedFormsDialog'
import { SubscriptionWarningBadge } from './SubscriptionWarningBadge'
import { AppearanceDialog } from './AppearanceDialog'
import { cn } from '@/lib/utils'
import { APP_NAME } from '@/lib/constants'
import { useHiddenModules } from '@/modules/settings/hooks/useCompanySettings'

function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <div className="w-8 h-8 2xl:w-9 2xl:h-9 rounded-full bg-[#5c9ead] flex items-center justify-center flex-shrink-0">
      <span className="text-white text-[11px] 2xl:text-[12px] font-semibold leading-none">{initials}</span>
    </div>
  )
}

export function Topbar() {
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const { user } = useAuthStore()
  const { activeCompany } = useCompanyStore()
  const { activeModule, isRibbonOpen, setActiveModule, openRibbon, closeRibbon, primaryTabs, activePrimaryTabId } = useTabStore()
  const activeTabLabel = primaryTabs.find((tab) => tab.id === activePrimaryTabId)?.label ?? APP_NAME
  const openTab = useOpenPrimaryTab()
  const hiddenModules = useHiddenModules()
  const { can, permissionsLoaded } = usePermission()
  const {
    isBusy,
    blocked,
    requestCloseDatabase,
    requestLogout,
    dismissBlocked,
    goToForm,
  } = useCompanySession()

  function handleModuleClick(moduleId: string) {
    const moduleKey = moduleId as ModuleKey
    const moduleConfig = MODULE_MAP[moduleKey]

    // Modul tanpa ribbon (mis. Laporan): langsung buka tab halaman daftarnya.
    if (moduleConfig?.opensListDirectly) {
      closeRibbon()
      openTab({
        id: moduleKey,
        menuKey: 'list',
        label: moduleConfig.label,
        module: moduleKey,
        path: moduleConfig.path,
      })
      return
    }

    if (activeModule === moduleKey && isRibbonOpen) {
      closeRibbon()
      return
    }

    setActiveModule(moduleKey)
    openRibbon()
  }

  return (
    <header className="fixed top-0 left-0 right-0 h-[52px] bg-[#326273] z-50 flex items-center px-4 gap-2 [--font-scale:1]">
      {/* Logo mark + product name */}
      <div className="flex items-center gap-2 mr-1 md:mr-3 flex-shrink-0">
        <div className="w-6 h-6 2xl:w-7 2xl:h-7 rounded-[6px] bg-[#5c9ead] flex items-center justify-center flex-shrink-0">
          <div className="w-[9px] h-[9px] 2xl:w-[10px] 2xl:h-[10px] rounded-[2px] bg-white/92" />
        </div>
        <span className="text-white font-semibold text-[14px] xl:text-[15px] 2xl:text-[17px] hidden md:block whitespace-nowrap">
          {APP_NAME}
        </span>
      </div>

      {/* HP: judul halaman aktif dan perusahaan menggantikan deretan ikon modul. */}
      <div className="min-w-0 flex-1 md:hidden">
        <p className="truncate text-[15px] font-semibold leading-tight text-white">{activeTabLabel}</p>
        {activeCompany && <p className="truncate text-[11px] leading-tight text-white/70">{activeCompany.name}</p>}
      </div>

      {/* Divider antara logo dan nav */}
      <div className="hidden md:block w-px h-5 bg-white/20 flex-shrink-0 mx-1" />

      {/* Module tabs — icon only with tooltip */}
      <TooltipProvider delayDuration={300}>
        <nav
          className="hidden md:flex items-stretch flex-1 overflow-x-auto no-scrollbar"
          aria-label="Modul"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeRibbon()
          }}
        >
          {TOP_MODULES.filter((mod) => !hiddenModules.has(mod.id) && (!permissionsLoaded || isModuleVisible(mod, can))).map((mod) => {
            const Icon = MODULE_ICONS[mod.id]
            const isActive = activeModule === mod.id

            return (
              <Tooltip key={mod.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={mod.label}
                    onClick={(event) => {
                      event.stopPropagation()
                      handleModuleClick(mod.id)
                    }}
                    className={cn(
                      'flex-shrink-0 w-10 xl:w-12 2xl:w-14 h-[52px] flex items-end justify-center pb-[10px] 2xl:pb-[9px]',
                      'transition-colors border-b-2 focus-visible:outline-none',
                      'focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-inset',
                      isActive
                        ? 'text-white border-[#e39774] bg-white/[0.08]'
                        : 'text-white/70 border-transparent hover:text-white hover:bg-white/[0.08]',
                    )}
                  >
                    {Icon && <Icon className="w-[18px] h-[18px] xl:w-[21px] xl:h-[21px] 2xl:w-6 2xl:h-6" strokeWidth={isActive ? 2.5 : 1.75} />}
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  sideOffset={4}
                  className="text-[12px] 2xl:text-[13px] px-2 py-1 bg-[#1e3a44] text-white border-none shadow-md"
                >
                  {mod.label}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </nav>
      </TooltipProvider>

      {/* Right: subscription warning + company name + avatar */}
      <div className="flex items-center gap-2 md:gap-3 md:ml-2 flex-shrink-0">
        <SubscriptionWarningBadge />
        {activeCompany && (
          <span className="text-white/70 text-[13px] 2xl:text-[14px] hidden md:block max-w-[140px] 2xl:max-w-[200px] truncate">
            {activeCompany.name}
          </span>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-full"
              aria-label="Menu pengguna"
            >
              <UserAvatar name={user?.name ?? 'U'} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="z-[70] w-[180px] border border-[#d9e2e5] shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
          >
            <div className="px-3 py-2">
              <p className="text-[14px] font-medium text-[#24323a] truncate">{user?.name}</p>
              <p className="text-[12px] text-[#64748b] truncate">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-[14px] gap-2 py-[7px] px-3 hover:bg-[#f8fbfc]">
              <User className="w-4 h-4" />
              Profil Saya
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setAppearanceOpen(true)}
              className="text-[14px] gap-2 py-[7px] px-3 hover:bg-[#f8fbfc]"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Tampilan
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/*
              Ganti perusahaan berjalan lewat sini: database yang sedang dibuka
              ditutup dulu, lalu user memilih perusahaan berikutnya di halaman
              pemilih. Tidak ada jalur "ganti langsung" — itu yang dulu membuat
              data perusahaan lama tetap tampil setelah berpindah.
            */}
            <DropdownMenuItem
              onClick={requestCloseDatabase}
              disabled={isBusy}
              className="text-[14px] gap-2 py-[7px] px-3 hover:bg-[#f8fbfc]"
            >
              <DatabaseBackup className="w-4 h-4" />
              Tutup Database
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={requestLogout}
              disabled={isBusy}
              className="text-[14px] gap-2 py-[7px] px-3 text-red-700 focus:text-red-700 hover:bg-[#f8fbfc]"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <UnsavedFormsDialog
        action={blocked?.action ?? null}
        forms={blocked?.forms ?? []}
        onClose={dismissBlocked}
        onGoToForm={goToForm}
      />
      <AppearanceDialog open={appearanceOpen} onOpenChange={setAppearanceOpen} />
    </header>
  )
}
