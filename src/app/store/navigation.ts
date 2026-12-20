/** Workspace navigation rail preference, persisted under `astrion:nav`. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function defaultCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  // Laptops get the compact rail by default; wide desktops start expanded.
  return window.innerWidth < 1440;
}

export interface NavigationState {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  toggleCollapsed: () => void;
}

export const useNavigation = create<NavigationState>()(
  persist(
    (set) => ({
      collapsed: defaultCollapsed(),
      setCollapsed: (collapsed) => set({ collapsed }),
      toggleCollapsed: () => set((state) => ({ collapsed: !state.collapsed })),
    }),
    {
      name: 'astrion:nav',
      version: 1,
      partialize: (state) => ({ collapsed: state.collapsed }),
    },
  ),
);
