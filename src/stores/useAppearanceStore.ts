import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type FontSizeChoice = 'auto' | 'normal' | 'large' | 'xlarge' | 'xxlarge'

export interface AppearanceState {
  fontSize: FontSizeChoice
  night: boolean
  setFontSize: (fontSize: FontSizeChoice) => void
  setNight: (night: boolean) => void
}

/**
 * Pengaturan tampilan per perangkat (ukuran huruf, mode malam). Disimpan di
 * browser ini saja, bukan di server, dan tidak berhubungan dengan sesi login.
 */
export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({
      fontSize: 'auto',
      night: false,
      setFontSize: (fontSize) => set({ fontSize }),
      setNight: (night) => set({ night }),
    }),
    {
      name: 'finlite-appearance',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ fontSize: state.fontSize, night: state.night }),
    },
  ),
)
