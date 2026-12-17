import { useAppearanceStore, type AppearanceState, type FontSizeChoice } from '@/stores/useAppearanceStore'

export interface FontSizeOption {
  value: FontSizeChoice
  label: string
  hint: string
}

export const FONT_SIZE_OPTIONS: FontSizeOption[] = [
  { value: 'auto', label: 'Otomatis', hint: 'Mengikuti lebar layar' },
  { value: 'normal', label: 'Normal', hint: '100%' },
  { value: 'large', label: 'Besar', hint: '115%' },
  { value: 'xlarge', label: 'Lebih besar', hint: '130%' },
  { value: 'xxlarge', label: 'Sangat besar', hint: '150%' },
]

const FIXED_SCALE: Record<Exclude<FontSizeChoice, 'auto'>, number> = {
  normal: 1,
  large: 1.15,
  xlarge: 1.3,
  xxlarge: 1.5,
}

/** Skala huruf yang berlaku. "Otomatis" membesarkan huruf di layar lebar (monitor 16 inci ke atas). */
export function resolveFontScale(choice: FontSizeChoice, viewportWidth: number): number {
  if (choice !== 'auto') return FIXED_SCALE[choice]
  if (viewportWidth >= 1920) return 1.2
  if (viewportWidth >= 1536) return 1.15
  return 1
}

function apply(state: Pick<AppearanceState, 'fontSize' | 'night'>): void {
  const root = document.documentElement
  root.style.setProperty('--font-scale', String(resolveFontScale(state.fontSize, window.innerWidth)))
  root.classList.toggle('night', state.night)
}

/** Pasang pengaturan tampilan saat aplikasi mulai dan ikuti perubahannya (termasuk ubah ukuran jendela). */
export function installAppearance(): void {
  apply(useAppearanceStore.getState())
  useAppearanceStore.subscribe(apply)
  window.addEventListener('resize', () => apply(useAppearanceStore.getState()))
}
