import { useTabStore } from '@/stores/useTabStore'
import { usePermission } from '@/hooks/usePermission'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { MODULE_MAP } from '@/router/moduleConfig'
import type { RibbonItem } from '@/router/moduleConfig'
import { cn } from '@/lib/utils'

function RibbonItemButton({
  item,
  isActive,
  onClick,
}: {
  item: RibbonItem
  isActive: boolean
  onClick: () => void
}) {
  const Icon = item.icon

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center justify-center gap-1 px-2.5 h-full min-w-[60px] max-w-[84px] xl:min-w-[68px] xl:max-w-[96px] 2xl:min-w-[76px] 2xl:max-w-[112px]',
        'transition-colors duration-100 border-b-2 flex-shrink-0',
        isActive
          ? 'bg-[#EFF9FB] border-[#5c9ead]'
          : 'border-transparent hover:bg-[#f8fbfc]',
      )}
    >
      <Icon
        className={cn(
          'w-[18px] h-[18px] xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 flex-shrink-0',
          isActive ? 'text-[#5c9ead]' : 'text-[#64748b]',
        )}
      />
      <span
        className={cn(
          'text-[10px] xl:text-[11px] 2xl:text-[12px] font-medium text-center w-full leading-[11px] xl:leading-[12px] 2xl:leading-[13px] line-clamp-2 break-words',
          isActive ? 'text-[#326273] font-semibold' : 'text-[#64748b]',
        )}
      >
        {item.label}
      </span>
    </button>
  )
}

export function RibbonPanel() {
  const {
    activeModule,
    activePrimaryTabId,
    isRibbonOpen,
    closeRibbon,
    primaryTabs,
  } = useTabStore()
  const { can, canAny, permissionsLoaded } = usePermission()
  const openTab = useOpenPrimaryTab()
  const activePrimaryTab = primaryTabs.find((tab) => tab.id === activePrimaryTabId)

  if (!activeModule) return null

  const moduleId = activeModule
  const moduleConfig = MODULE_MAP[moduleId]

  const visibleItems = (moduleConfig?.ribbonItems ?? []).filter((item) => {
    if (permissionsLoaded && item.permission && !(Array.isArray(item.permission) ? canAny(item.permission) : can(item.permission))) return false
    return true
  })

  // Modul tanpa item ribbon (mis. Laporan) tidak boleh memunculkan panel kosong.
  if (visibleItems.length === 0) return null

  function handleItemClick(item: RibbonItem) {
    openTab({
      id: `${activeModule}-${item.id}`,
      menuKey: item.id,
      label: item.label,
      module: moduleId,
      path: item.path,
    })
    closeRibbon()
  }

  const activeId = activePrimaryTab?.module === activeModule ? activePrimaryTab.menuKey : null

  return (
    <div
      className={cn(
        // [--font-scale:1]: bilah menu sudah punya ukuran sendiri per lebar layar, jangan ikut pengaturan Tampilan.
        'no-print fixed left-0 right-0 top-[52px] z-[60] h-[64px] overflow-hidden bg-white border-b border-[#d9e2e5] [--font-scale:1]',
        'transition-all duration-150 ease-out',
        isRibbonOpen
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-1 opacity-0 pointer-events-none',
      )}
    >
      <div className="flex h-[64px] items-stretch overflow-x-auto overflow-y-hidden no-scrollbar px-1">
        {visibleItems.map((item, index) => {
          // Pemisah antar grup. Ribbon adalah strip horizontal 64px, bukan menu
          // bertingkat — jadi grup ditandai garis, bukan submenu. Modul tanpa
          // `group` tidak pernah memunculkan pemisah dan tampil persis seperti
          // sebelumnya.
          const previousGroup = index > 0 ? visibleItems[index - 1].group : undefined
          const needsDivider = !!item.group && index > 0 && item.group !== previousGroup

          return (
            <div key={item.id} className="flex items-stretch">
              {needsDivider && <div className="my-3 w-px flex-shrink-0 bg-[#e2e8f0]" aria-hidden="true" />}
              <RibbonItemButton
                item={item}
                isActive={activeId === item.id}
                onClick={() => handleItemClick(item)}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
