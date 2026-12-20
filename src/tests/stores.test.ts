import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPreferencesToDocument, DEFAULT_PREFERENCES, usePreferences } from '../app/store/preferences';
import { useInvestigations } from '../app/store/investigations';
import { useActivity } from '../app/store/activity';
import { MAX_SELECTED_PLANETS, useCompareStore } from '../app/store/compare';
import { useNavigation } from '../app/store/navigation';
import { resetDataStore, useDataStore } from '../app/store/data';

vi.mock('../services/data/repositories', () => ({
  loadClimateDataset: vi.fn(),
  loadExoplanetDataset: vi.fn(),
  resetDatasetCaches: vi.fn(),
}));

import { loadClimateDataset, loadExoplanetDataset, resetDatasetCaches } from '../services/data/repositories';

const mockedLoadClimate = vi.mocked(loadClimateDataset);
const mockedLoadExoplanets = vi.mocked(loadExoplanetDataset);
const mockedResetCaches = vi.mocked(resetDatasetCaches);

function stored<T>(key: string): { state: T } | null {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as { state: T }) : null;
}

beforeEach(() => {
  vi.clearAllMocks();
  usePreferences.setState({ ...DEFAULT_PREFERENCES });
  useInvestigations.setState({ items: [] });
  useActivity.setState({ recents: [], missions: {} });
  useCompareStore.setState({ planetSelection: ['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b', 'Kepler-452 b', '55 Cnc d'] });
  useNavigation.setState({ collapsed: true });
  resetDataStore();
  document.documentElement.removeAttribute('data-text-size');
  document.documentElement.removeAttribute('data-contrast');
  document.documentElement.removeAttribute('data-motion');
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('lang');
});

describe('preferences store', () => {
  it('starts from the documented defaults and persists every change under astrion:preferences', () => {
    expect(DEFAULT_PREFERENCES).toEqual({
      language: 'en',
      explanationLevel: 'student',
      textSize: 'normal',
      contrast: 'normal',
      motion: 'system',
      theme: 'light',
    });
    usePreferences.getState().setLanguage('hi');
    usePreferences.getState().setExplanationLevel('beginner');
    usePreferences.getState().setTextSize('large');
    usePreferences.getState().setContrast('high');
    usePreferences.getState().setMotion('reduce');
    usePreferences.getState().setTheme('dark');
    const persisted = stored<Record<string, unknown>>('astrion:preferences');
    expect(persisted?.state).toEqual({
      language: 'hi',
      explanationLevel: 'beginner',
      textSize: 'large',
      contrast: 'high',
      motion: 'reduce',
      theme: 'dark',
    });
    usePreferences.getState().resetPreferences();
    expect(usePreferences.getState().language).toBe('en');
    expect(usePreferences.getState().textSize).toBe('normal');
  });

  it('applies preferences to the document element', () => {
    applyPreferencesToDocument({ language: 'hi', explanationLevel: 'advanced', textSize: 'xlarge', contrast: 'high', motion: 'reduce', theme: 'light' });
    const root = document.documentElement;
    expect(root.dataset.textSize).toBe('xlarge');
    expect(root.dataset.contrast).toBe('high');
    expect(root.dataset.motion).toBe('reduce');
    expect(root.dataset.theme).toBe('light');
    expect(root.lang).toBe('hi');
    applyPreferencesToDocument(DEFAULT_PREFERENCES);
    expect(root.lang).toBe('en');
  });
});

describe('investigations store', () => {
  const draft = {
    kind: 'evidence' as const,
    title: 'Jamshedpur temperature trend',
    question: 'Has the average temperature changed?',
    route: '/evidence',
    params: { q: 'climate-temperature-trend' } as Record<string, string | number | boolean>,
    periodLabel: '1991–2025',
    conclusion: { classification: 'supported' as const, statement: 'Warming direction supported.' },
    explanation: 'Paragraph one.',
    findings: [{ label: 'Trend', value: '+0.31°C per decade' }],
    limitations: ['Local evidence only.'],
    sources: [{ label: 'Open-Meteo', url: 'https://open-meteo.com/' }],
    units: 'en',
  };

  it('saves, lists newest first, updates notes, renames and removes records', () => {
    const id1 = useInvestigations.getState().saveInvestigation(draft);
    const id2 = useInvestigations.getState().saveInvestigation({ ...draft, title: 'Second report' });
    expect(id1).not.toBe(id2);
    expect(useInvestigations.getState().items.map((i) => i.id)).toEqual([id2, id1]);

    const first = useInvestigations.getState().items.find((i) => i.id === id1)!;
    expect(first.notes).toBe('');
    expect(first.createdAt).toBe(first.updatedAt);
    expect(first.route).toBe('/evidence');
    expect(first.params).toEqual({ q: 'climate-temperature-trend' });

    useInvestigations.getState().updateNotes(id1, 'My notes');
    expect(useInvestigations.getState().items.find((i) => i.id === id1)?.notes).toBe('My notes');

    useInvestigations.getState().renameInvestigation(id1, '  Renamed report  ');
    expect(useInvestigations.getState().items.find((i) => i.id === id1)?.title).toBe('Renamed report');
    // A blank rename keeps the previous title.
    useInvestigations.getState().renameInvestigation(id1, '   ');
    expect(useInvestigations.getState().items.find((i) => i.id === id1)?.title).toBe('Renamed report');

    const persisted = stored<{ items: { id: string; notes: string }[] }>('astrion:investigations');
    expect(persisted?.state.items).toHaveLength(2);
    expect(persisted?.state.items.find((i) => i.id === id1)?.notes).toBe('My notes');

    useInvestigations.getState().removeInvestigation(id1);
    expect(useInvestigations.getState().items.map((i) => i.id)).toEqual([id2]);
    useInvestigations.getState().clearInvestigations();
    expect(useInvestigations.getState().items).toEqual([]);
  });

  it('re-saving the same id keeps its notes and createdAt while refreshing content', () => {
    const id = useInvestigations.getState().saveInvestigation(draft);
    useInvestigations.getState().updateNotes(id, 'Keep me');
    const created = useInvestigations.getState().items[0].createdAt;
    useInvestigations.getState().saveInvestigation({ ...draft, id, title: 'Updated title' });
    const items = useInvestigations.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Updated title');
    expect(items[0].notes).toBe('Keep me');
    expect(items[0].createdAt).toBe(created);
  });
});

describe('activity store', () => {
  it('keeps at most 12 recent items, deduplicated by kind+route+title, newest first', () => {
    const { addRecent } = useActivity.getState();
    addRecent({ kind: 'climate', route: '#/climate', title: 'Climate' });
    addRecent({ kind: 'space', route: '#/space', title: 'Space' });
    addRecent({ kind: 'climate', route: '#/climate', title: 'Climate' });
    expect(useActivity.getState().recents).toHaveLength(2);
    expect(useActivity.getState().recents[0].title).toBe('Climate');

    for (let i = 0; i < 15; i += 1) addRecent({ kind: 'dataset', route: `#/p${i}`, title: `Page ${i}` });
    expect(useActivity.getState().recents).toHaveLength(12);
    expect(useActivity.getState().recents[0].title).toBe('Page 14');
    expect(stored<{ recents: unknown[] }>('astrion:activity')?.state.recents).toHaveLength(12);
    useActivity.getState().clearRecents();
    expect(useActivity.getState().recents).toEqual([]);
  });

  it('tracks mission drafts, completion, reopening and reset', () => {
    const { saveMissionDraft, completeMission, reopenMission, resetMissions } = useActivity.getState();
    saveMissionDraft('m1', { hypothesis: 'My hypothesis', stepsDone: ['step-1'] });
    expect(useActivity.getState().missions.m1).toMatchObject({
      missionId: 'm1',
      completed: false,
      hypothesis: 'My hypothesis',
      stepsDone: ['step-1'],
    });
    saveMissionDraft('m1', { answer: 'My answer' });
    expect(useActivity.getState().missions.m1.hypothesis).toBe('My hypothesis');
    expect(useActivity.getState().missions.m1.answer).toBe('My answer');

    completeMission('m1');
    expect(useActivity.getState().missions.m1.completed).toBe(true);
    expect(useActivity.getState().missions.m1.completedAt).toBeTruthy();
    expect(stored<{ missions: Record<string, { completed: boolean }> }>('astrion:activity')?.state.missions.m1.completed).toBe(true);

    reopenMission('m1');
    expect(useActivity.getState().missions.m1.completed).toBe(false);
    reopenMission('does-not-exist');
    expect(Object.keys(useActivity.getState().missions)).toEqual(['m1']);

    resetMissions();
    expect(useActivity.getState().missions).toEqual({});
  });
});

describe('compare store', () => {
  it('adds, toggles and removes planets with a hard cap', () => {
    const store = useCompareStore.getState();
    store.resetPlanets();
    expect(useCompareStore.getState().planetSelection).toHaveLength(5);
    expect(useCompareStore.getState().addPlanet('TRAPPIST-1 e')).toBe(false); // duplicate
    expect(useCompareStore.getState().addPlanet('')).toBe(false);
    expect(useCompareStore.getState().addPlanet('Earth 2 b')).toBe(true);
    expect(useCompareStore.getState().planetSelection).toContain('Earth 2 b');

    for (let i = 0; i < 20; i += 1) useCompareStore.getState().addPlanet(`Planet ${i}`);
    expect(useCompareStore.getState().planetSelection).toHaveLength(MAX_SELECTED_PLANETS);
    expect(useCompareStore.getState().addPlanet('One too many')).toBe(false);

    useCompareStore.getState().togglePlanet('Planet 0');
    expect(useCompareStore.getState().planetSelection).not.toContain('Planet 0');
    useCompareStore.getState().togglePlanet('Planet 0');
    expect(useCompareStore.getState().planetSelection).toContain('Planet 0');
    useCompareStore.getState().togglePlanet('Over the cap');
    expect(useCompareStore.getState().planetSelection).toHaveLength(MAX_SELECTED_PLANETS);

    useCompareStore.getState().removePlanet('Planet 0');
    expect(useCompareStore.getState().planetSelection).not.toContain('Planet 0');
    useCompareStore.getState().setPlanets(Array.from({ length: 20 }, (_, i) => `P${i}`));
    expect(useCompareStore.getState().planetSelection).toHaveLength(MAX_SELECTED_PLANETS);
    expect(stored<{ planetSelection: string[] }>('astrion:compare')?.state.planetSelection).toHaveLength(MAX_SELECTED_PLANETS);
    useCompareStore.getState().resetPlanets();
    expect(useCompareStore.getState().planetSelection).toEqual(['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b', 'Kepler-452 b', '55 Cnc d']);
  });
});

describe('navigation rail store', () => {
  it('toggles the collapsed state and persists it under astrion:nav', () => {
    useNavigation.getState().setCollapsed(true);
    expect(stored<{ collapsed: boolean }>('astrion:nav')?.state.collapsed).toBe(true);
    useNavigation.getState().toggleCollapsed();
    expect(useNavigation.getState().collapsed).toBe(false);
    expect(stored<{ collapsed: boolean }>('astrion:nav')?.state.collapsed).toBe(false);
    useNavigation.getState().toggleCollapsed();
    expect(useNavigation.getState().collapsed).toBe(true);
    expect(stored<{ collapsed: boolean }>('astrion:nav')?.state.collapsed).toBe(true);
  });
});

describe('data store', () => {
  const fakeClimate = { schemaVersion: 1, id: 'c' } as never;
  const fakeExoplanets = { schemaVersion: 1, id: 'e' } as never;

  it('loads datasets once and ignores repeated ensure calls while ready or loading', async () => {
    let resolveClimate!: (value: never) => void;
    mockedLoadClimate.mockReturnValue(new Promise((resolve) => (resolveClimate = resolve)));
    mockedLoadExoplanets.mockResolvedValue(fakeExoplanets);

    const p1 = useDataStore.getState().ensureClimate();
    const p2 = useDataStore.getState().ensureClimate();
    expect(useDataStore.getState().climateStatus).toBe('loading');
    expect(mockedLoadClimate).toHaveBeenCalledTimes(1);
    resolveClimate(fakeClimate);
    await Promise.all([p1, p2]);
    expect(useDataStore.getState()).toMatchObject({ climate: fakeClimate, climateStatus: 'ready', climateError: null });
    await useDataStore.getState().ensureClimate();
    expect(mockedLoadClimate).toHaveBeenCalledTimes(1);

    await useDataStore.getState().ensureExoplanets();
    expect(useDataStore.getState()).toMatchObject({ exoplanets: fakeExoplanets, exoplanetStatus: 'ready' });
    await useDataStore.getState().ensureExoplanets();
    expect(mockedLoadExoplanets).toHaveBeenCalledTimes(1);
  });

  it('records errors and retries by clearing caches', async () => {
    mockedLoadClimate.mockRejectedValueOnce(new Error('offline climate'));
    await useDataStore.getState().ensureClimate();
    expect(useDataStore.getState().climateStatus).toBe('error');
    expect(useDataStore.getState().climateError).toBe('offline climate');
    expect(useDataStore.getState().climate).toBeNull();

    mockedLoadClimate.mockResolvedValueOnce(fakeClimate);
    await useDataStore.getState().retryClimate();
    expect(mockedResetCaches).toHaveBeenCalled();
    expect(useDataStore.getState()).toMatchObject({ climate: fakeClimate, climateStatus: 'ready', climateError: null });

    mockedLoadExoplanets.mockRejectedValueOnce('not an error object');
    await useDataStore.getState().ensureExoplanets();
    expect(useDataStore.getState().exoplanetStatus).toBe('error');
    expect(useDataStore.getState().exoplanetError).toMatch(/could not be loaded/);

    mockedLoadExoplanets.mockResolvedValueOnce(fakeExoplanets);
    await useDataStore.getState().retryExoplanets();
    expect(useDataStore.getState()).toMatchObject({ exoplanets: fakeExoplanets, exoplanetStatus: 'ready', exoplanetError: null });
  });
});
