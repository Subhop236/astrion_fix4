import { create } from 'zustand';
import { fetchNasaLive, readNasaCache, type NasaLiveSnapshot } from '../../services/data/nasaLive';

interface NasaLiveState {
  enabled: boolean;
  loading: boolean;
  snapshot: NasaLiveSnapshot | null;
  error: string | null;
  setEnabled: (enabled: boolean) => void;
  refresh: () => Promise<void>;
}
let pollTimer: ReturnType<typeof setInterval> | null = null;
let activeRequest: AbortController | null = null;

export const useNasaLiveStore = create<NasaLiveState>((set, get) => ({
  enabled: false,
  loading: false,
  snapshot: readNasaCache(),
  error: null,
  refresh: async () => {
    if (activeRequest) return;
    const controller = new AbortController(); activeRequest = controller;
    set({ loading: true, error: null });
    try { const snapshot = await fetchNasaLive(controller.signal); set({ snapshot, error: null }); }
    catch (cause) { if (!controller.signal.aborted) set({ error: cause instanceof Error ? cause.message : 'NASA data request failed' }); }
    finally { if (activeRequest === controller) activeRequest = null; if (!controller.signal.aborted) set({ loading: false }); }
  },
  setEnabled: (enabled) => {
    if (enabled === get().enabled) return;
    set({ enabled });
    if (enabled) {
      void get().refresh();
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(() => { if (!document.hidden) void get().refresh(); }, 15 * 60_000);
    } else {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = null;
      activeRequest?.abort(); activeRequest = null;
      set({ loading: false });
    }
  },
}));
