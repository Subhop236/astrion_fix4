/** Saved investigations and notes, persisted locally under `astrion:investigations`. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SavedInvestigation } from '../../types';

export interface InvestigationsState {
  items: SavedInvestigation[];
  saveInvestigation: (input: Omit<SavedInvestigation, 'id' | 'createdAt' | 'updatedAt' | 'notes'> & { notes?: string; id?: string }) => string;
  updateNotes: (id: string, notes: string) => void;
  renameInvestigation: (id: string, title: string) => void;
  removeInvestigation: (id: string) => void;
  clearInvestigations: () => void;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useInvestigations = create<InvestigationsState>()(
  persist(
    (set) => ({
      items: [],
      saveInvestigation: (input) => {
        const now = new Date().toISOString();
        const id = input.id ?? makeId();
        set((state) => {
          const existing = state.items.find((item) => item.id === id);
          const record: SavedInvestigation = {
            ...input,
            id,
            notes: input.notes ?? existing?.notes ?? '',
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          };
          return {
            items: existing
              ? state.items.map((item) => (item.id === id ? record : item))
              : [record, ...state.items],
          };
        });
        return id;
      },
      updateNotes: (id, notes) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, notes, updatedAt: new Date().toISOString() } : item,
          ),
        })),
      renameInvestigation: (id, title) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, title: title.trim() || item.title, updatedAt: new Date().toISOString() } : item,
          ),
        })),
      removeInvestigation: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
      clearInvestigations: () => set({ items: [] }),
    }),
    {
      name: 'astrion:investigations',
      version: 1,
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
