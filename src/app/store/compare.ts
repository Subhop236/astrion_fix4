/** Shared planet selection used by Space Lab and Compare Studio; persisted under `astrion:compare`. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PERIOD_SELECTION } from '../../engine/reasoning/spaceInvestigations';

export const MAX_SELECTED_PLANETS = 12;

export interface CompareState {
  planetSelection: string[];
  addPlanet: (name: string) => boolean;
  removePlanet: (name: string) => void;
  togglePlanet: (name: string) => void;
  setPlanets: (names: string[]) => void;
  resetPlanets: () => void;
}

export const useCompareStore = create<CompareState>()(
  persist(
    (set, get) => ({
      planetSelection: [...DEFAULT_PERIOD_SELECTION],
      addPlanet: (name) => {
        const current = get().planetSelection;
        if (!name || current.includes(name) || current.length >= MAX_SELECTED_PLANETS) return false;
        set({ planetSelection: [...current, name] });
        return true;
      },
      removePlanet: (name) => set({ planetSelection: get().planetSelection.filter((n) => n !== name) }),
      togglePlanet: (name) => {
        const current = get().planetSelection;
        if (current.includes(name)) set({ planetSelection: current.filter((n) => n !== name) });
        else if (current.length < MAX_SELECTED_PLANETS) set({ planetSelection: [...current, name] });
      },
      setPlanets: (names) => set({ planetSelection: names.slice(0, MAX_SELECTED_PLANETS) }),
      resetPlanets: () => set({ planetSelection: [...DEFAULT_PERIOD_SELECTION] }),
    }),
    {
      name: 'astrion:compare',
      version: 1,
      partialize: (state) => ({ planetSelection: state.planetSelection }),
    },
  ),
);
