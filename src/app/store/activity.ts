/** Recent activity and mission progress, persisted locally under `astrion:activity`. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MissionProgress, RecentItem } from '../../types';

const MAX_RECENTS = 12;

export interface ActivityState {
  recents: RecentItem[];
  missions: Record<string, MissionProgress>;
  addRecent: (item: Omit<RecentItem, 'id' | 'viewedAt'>) => void;
  clearRecents: () => void;
  saveMissionDraft: (missionId: string, patch: Partial<Pick<MissionProgress, 'hypothesis' | 'answer' | 'stepsDone'>>) => void;
  completeMission: (missionId: string) => void;
  reopenMission: (missionId: string) => void;
  resetMissions: () => void;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useActivity = create<ActivityState>()(
  persist(
    (set) => ({
      recents: [],
      missions: {},
      addRecent: (item) =>
        set((state) => {
          const key = `${item.kind}:${item.route}:${item.title}`;
          const filtered = state.recents.filter((r) => `${r.kind}:${r.route}:${r.title}` !== key);
          const next: RecentItem = { ...item, id: makeId(), viewedAt: new Date().toISOString() };
          return { recents: [next, ...filtered].slice(0, MAX_RECENTS) };
        }),
      clearRecents: () => set({ recents: [] }),
      saveMissionDraft: (missionId, patch) =>
        set((state) => {
          const existing: MissionProgress =
            state.missions[missionId] ?? { missionId, completed: false, stepsDone: [], updatedAt: new Date().toISOString() };
          return {
            missions: {
              ...state.missions,
              [missionId]: { ...existing, ...patch, updatedAt: new Date().toISOString() },
            },
          };
        }),
      completeMission: (missionId) =>
        set((state) => {
          const existing: MissionProgress =
            state.missions[missionId] ?? { missionId, completed: false, stepsDone: [], updatedAt: new Date().toISOString() };
          const now = new Date().toISOString();
          return {
            missions: {
              ...state.missions,
              [missionId]: { ...existing, completed: true, completedAt: existing.completedAt ?? now, updatedAt: now },
            },
          };
        }),
      reopenMission: (missionId) =>
        set((state) => {
          const existing = state.missions[missionId];
          if (!existing) return state;
          return {
            missions: {
              ...state.missions,
              [missionId]: { ...existing, completed: false, updatedAt: new Date().toISOString() },
            },
          };
        }),
      resetMissions: () => set({ missions: {} }),
    }),
    {
      name: 'astrion:activity',
      version: 1,
      partialize: (state) => ({ recents: state.recents, missions: state.missions }),
    },
  ),
);
