/** Application shell: cinematic landing top bar, workspace icon rail, compact toolbar, search palette. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookMarked,
  ChevronDown,
  CloudSun,
  Compass,
  Database,
  FlaskConical,
  GitCompareArrows,
  GraduationCap,
  Info,
  Languages,
  LayoutDashboard,
  Menu,
  NotebookPen,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  Moon,
  RefreshCw,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useOnlineStatus, useUi } from '../app/hooks';
import { useDataStore, useNavigation, usePreferences } from '../app/store';
import { classNames } from '../utils/format';
import { Modal } from './ui';
import { useNasaLiveStore } from '../app/store/nasaLive';

interface NavItem {
  to: string;
  icon: LucideIcon;
  en: string;
  hi: string;
  end?: boolean;
}

const NAV_GROUPS: { id: string; en: string; hi: string; items: NavItem[] }[] = [
  {
    id: 'workspace',
    en: 'Workspace',
    hi: 'कार्यक्षेत्र',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, en: 'Dashboard', hi: 'डैशबोर्ड' },
      { to: '/climate', icon: CloudSun, en: 'Climate Lab', hi: 'क्लाइमेट लैब' },
      { to: '/space', icon: Orbit, en: 'Space Lab', hi: 'स्पेस लैब' },
      { to: '/evidence', icon: FlaskConical, en: 'Evidence Engine', hi: 'साक्ष्य इंजन' },
    ],
  },
  {
    id: 'research',
    en: 'Research',
    hi: 'अनुसंधान',
    items: [
      { to: '/missions', icon: Compass, en: 'Missions', hi: 'मिशन' },
      { to: '/compare', icon: GitCompareArrows, en: 'Compare Studio', hi: 'तुलना स्टूडियो' },
      { to: '/datasets', icon: Database, en: 'Datasets', hi: 'डेटासेट' },
      { to: '/investigations', icon: NotebookPen, en: 'My Investigations', hi: 'मेरी जाँचें' },
    ],
  },
  {
    id: 'resources',
    en: 'Resources',
    hi: 'संसाधन',
    items: [
      { to: '/learn', icon: GraduationCap, en: 'Learn', hi: 'सीखें' },
      { to: '/sources', icon: BookMarked, en: 'Sources', hi: 'स्रोत' },
      { to: '/settings', icon: Settings, en: 'Settings', hi: 'सेटिंग्स' },
      { to: '/about', icon: Info, en: 'About', hi: 'परिचय' },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((group) => group.items);

const PALETTE_PAGES: { to: string; en: string; hi: string; keywords: string; kind: 'route' }[] = [
  { to: '/', en: 'Home', hi: 'होम', keywords: 'landing earth start', kind: 'route' },
  { to: '/dashboard', en: 'Dashboard', hi: 'डैशबोर्ड', keywords: 'overview workspace recents progress', kind: 'route' },
  { to: '/climate', en: 'Climate Lab', hi: 'क्लाइमेट लैब', keywords: 'temperature rainfall monsoon city era5 weather', kind: 'route' },
  { to: '/space', en: 'Space Lab', hi: 'स्पेस लैब', keywords: 'exoplanet planets nasa trappist catalogue', kind: 'route' },
  { to: '/evidence', en: 'Evidence Engine', hi: 'साक्ष्य इंजन', keywords: 'guided questions evidence experiments', kind: 'route' },
  { to: '/missions', en: 'Missions', hi: 'मिशन', keywords: 'activities challenges notebook', kind: 'route' },
  { to: '/compare', en: 'Compare Studio', hi: 'तुलना स्टूडियो', keywords: 'cities periods planets compare', kind: 'route' },
  { to: '/datasets', en: 'Datasets', hi: 'डेटासेट', keywords: 'download csv import data quality', kind: 'route' },
  { to: '/investigations', en: 'My Investigations', hi: 'मेरी जाँचें', keywords: 'saved notes reports', kind: 'route' },
  { to: '/learn', en: 'Learn', hi: 'सीखें', keywords: 'glossary definitions concepts diagrams', kind: 'route' },
  { to: '/sources', en: 'Sources & Methods', hi: 'स्रोत और विधियाँ', keywords: 'references citations methodology limitations formulas', kind: 'route' },
  { to: '/settings', en: 'Settings', hi: 'सेटिंग्स', keywords: 'language hindi text size contrast motion preferences', kind: 'route' },
  { to: '/about', en: 'About ASTRION', hi: 'ASTRION के बारे में', keywords: 'project principles credits limits', kind: 'route' },
];

const GUIDED_SEARCH: { id: string; en: string; hi: string; keywords: string; kind: 'guided' }[] = [
  { id: 'climate-temperature-trend', en: 'Is my city getting warmer?', hi: 'क्या मेरा शहर गर्म हो रहा है?', keywords: 'temperature trend warming slope city', kind: 'guided' },
  { id: 'climate-rainfall-compare', en: 'Which city receives more rain?', hi: 'किस शहर में अधिक वर्षा होती है?', keywords: 'rainfall compare monsoon cities rain', kind: 'guided' },
  { id: 'climate-baseline-anomaly', en: 'Does the baseline change the result?', hi: 'क्या आधार बदलने से परिणाम बदलता है?', keywords: 'baseline anomaly reference period', kind: 'guided' },
  { id: 'space-earth-sized', en: 'Does Earth-sized mean Earth-like?', hi: 'क्या पृथ्वी-आकार का अर्थ पृथ्वी-जैसा है?', keywords: 'earth sized earth like radius exoplanet', kind: 'guided' },
  { id: 'space-trappist-differences', en: 'How different are seven neighbouring worlds?', hi: 'सात पड़ोसी दुनियाँ कितनी भिन्न हैं?', keywords: 'trappist seven neighbouring planets', kind: 'guided' },
  { id: 'space-shorter-period', en: 'How long is a year on another planet?', hi: 'दूसरे ग्रह पर एक वर्ष कितना लंबा है?', keywords: 'period year orbit exoplanet', kind: 'guided' },
];

const RESOURCE_LINKS = [
  { to: '/learn', en: 'Learn', hi: 'सीखें' },
  { to: '/sources', en: 'Sources & Methods', hi: 'स्रोत और विधियाँ' },
  { to: '/datasets', en: 'Datasets', hi: 'डेटासेट' },
  { to: '/about', en: 'About', hi: 'परिचय' },
];

/* ------------------------------ Brand mark ------------------------------- */

export function BrandMark({
  compact = false,
  tone,
}: {
  compact?: boolean;
  tone?: 'light' | 'dark';
}) {
  const theme = usePreferences((s) => s.theme);
  const resolvedTone = tone ?? (theme === 'dark' ? 'dark' : 'light');
  const ink = resolvedTone === 'dark' ? '#EAF2FF' : '#1D386C';
  const soft = resolvedTone === 'dark' ? 'rgba(190,208,234,0.82)' : '#526474';
  return (
    <span className="flex items-center gap-2.5">
      {/* Geometric A with orbit arc, four-point star, slingshot orbit and planet dots —
          vector redraw of the team-supplied ASTRION logo reference. */}
      <svg width="38" height="38" viewBox="0 0 128 128" aria-hidden="true" className="shrink-0">
        <g fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d="M38 108 C 13 78, 21 36, 55 25" strokeWidth="5" />
          <path d="M36 116 L 64 49 L 92 116" strokeWidth="6.8" strokeLinecap="butt" strokeLinejoin="miter" />
          <path d="M49 116 L 64 72 L 79 116" strokeWidth="5.4" strokeLinecap="butt" strokeLinejoin="miter" />
          <path d="M30 107 C 55 101, 88 86, 117 61" strokeWidth="4.8" />
        </g>
        <path d="M64 1 L68.5 14 L79 19 L68.5 24 L64 37 L59.5 24 L49 19 L59.5 14 Z" fill={ink} />
        <path d="M125 52 A 8 8 0 1 1 113 62 A 6.2 6.2 0 1 0 125 52 Z" fill={ink} />
        <g fill={ink}>
          <circle cx="52" cy="122" r="2" />
          <circle cx="60" cy="125" r="2.5" />
          <circle cx="68.5" cy="127" r="3.7" />
          <circle cx="77" cy="125" r="2.5" />
          <circle cx="85" cy="122" r="2" />
          <circle cx="110" cy="105" r="2.3" />
          <circle cx="114" cy="93" r="3.2" />
        </g>
      </svg>
      {compact ? null : (
        <span className="leading-none">
          <span className="flex items-center" style={{ color: ink }} aria-hidden="true">
            <span
              className="-mr-[0.15em] text-[1.06rem] font-extrabold tracking-[0.15em]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ASTR
            </span>
            <span
              className="relative mx-[0.12em] inline-block h-[0.72em] w-[0.72em] shrink-0 rounded-full border-[0.1em]"
              style={{ borderColor: ink, fontSize: '1.06rem' }}
            >
              <span
                className="absolute left-1/2 top-1/2 h-[0.15em] w-[0.15em] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ backgroundColor: ink }}
              />
            </span>
            <span
              className="-mr-[0.15em] text-[1.06rem] font-extrabold tracking-[0.15em]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              N
            </span>
          </span>
          <span className="sr-only">ASTRION</span>
          <span
            className="mt-1 block text-[0.56rem] font-semibold uppercase tracking-[0.14em]"
            style={{ color: soft }}
          >
            Earth &amp; Space Observatory
          </span>
        </span>
      )}
    </span>
  );
}

/* ----------------------------- Data status ------------------------------- */

export function DataStatusChip({ compact = false }: { compact?: boolean }) {
  const { t } = useUi();
  const online = useOnlineStatus();
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const anyError = climateStatus === 'error' || exoplanetStatus === 'error';
  const anyLoading = climateStatus === 'loading' || exoplanetStatus === 'loading' || climateStatus === 'idle' || exoplanetStatus === 'idle';

  let tone = 'bg-success-soft text-[#0c5650]';
  let label = t('Bundled data loaded', 'बंडल डेटा लोड है');
  let Icon = Database;
  if (anyError) {
    tone = 'bg-danger-soft text-danger-ink';
    label = t('Dataset error — retry', 'डेटासेट त्रुटि — पुनः प्रयास');
    Icon = Info;
  } else if (anyLoading) {
    tone = 'bg-canvas text-ink-soft';
    label = t('Loading datasets…', 'डेटासेट लोड हो रहे हैं…');
  } else if (!online) {
    tone = 'bg-warn-soft text-warn-ink';
    label = t('Offline · bundled data ready', 'ऑफ़लाइन · बंडल डेटा तैयार');
    Icon = WifiOff;
  }
  return (
    <span className={classNames('badge whitespace-normal text-left', tone)} role="status" data-testid="data-status-chip">
      <Icon size={12} aria-hidden="true" className="shrink-0" />
      {compact ? <span className="sm:hidden">{online ? t('Data', 'डेटा') : t('Offline', 'ऑफ़लाइन')}</span> : null}
      <span className={compact ? 'hidden sm:inline' : undefined}>{label}</span>
    </span>
  );
}

/* ---------------------------- Command palette ---------------------------- */

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useUi();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const trimmed = query.trim().toLowerCase();

  interface Row {
    key: string;
    label: string;
    hint: string;
    icon: LucideIcon;
    run: () => void;
  }

  const rows = useMemo<Row[]>(() => {
    const match = (text: string) => !trimmed || text.toLowerCase().includes(trimmed);
    const routeRows: Row[] = PALETTE_PAGES.filter((page) => match(`${page.en} ${page.hi} ${page.keywords}`)).map((page) => ({
      key: `route-${page.to}`,
      label: language === 'hi' ? page.hi : page.en,
      hint: t('Route', 'मार्ग'),
      icon: page.to === '/' ? Compass : page.to === '/climate' ? CloudSun : page.to === '/space' ? Orbit : page.to === '/evidence' ? FlaskConical : Search,
      run: () => navigate(page.to),
    }));
    const guidedRows: Row[] = GUIDED_SEARCH.filter((item) => match(`${item.en} ${item.hi} ${item.keywords}`)).map((item) => ({
      key: `guided-${item.id}`,
      label: language === 'hi' ? item.hi : item.en,
      hint: t('Guided investigation', 'निर्देशित जाँच'),
      icon: FlaskConical,
      run: () => navigate(`/evidence?q=${item.id}`),
    }));
    return [...routeRows, ...guidedRows];
  }, [trimmed, language, navigate, t]);

  const runRow = (row: Row | undefined) => {
    if (!row) return;
    row.run();
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(Math.max(rows.length - 1, 0), i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runRow(rows[activeIndex] ?? rows[0]);
    }
  };

  const routeRows = rows.filter((row) => row.key.startsWith('route-'));
  const guidedRows = rows.filter((row) => row.key.startsWith('guided-'));

  return (
    <Modal open={open} onClose={onClose} title={t('Search ASTRION', 'ASTRION में खोजें')}>
      <label htmlFor="palette-input" className="sr-only">
        {t('Search routes and guided investigations', 'मार्ग और निर्देशित जाँचें खोजें')}
      </label>
      <div className="relative">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input
          id="palette-input"
          data-autofocus
          className="input !pl-9"
          type="search"
          autoComplete="off"
          placeholder={t('Search pages and guided investigations…', 'पृष्ठ और निर्देशित जाँचें खोजें…')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-autocomplete="list"
          aria-activedescendant={rows[activeIndex] ? `palette-row-${activeIndex}` : undefined}
        />
      </div>
      <p className="mt-2 text-[0.72rem] text-ink-soft">
        {t('Jump to a page or one of the six guided investigations. Use ↑ ↓ and Enter.', 'किसी पृष्ठ या छह निर्देशित जाँचों में से एक पर जाएँ। ↑ ↓ और Enter का उपयोग करें।')}
      </p>
      <div id="palette-results" className="mt-3 max-h-[52vh] space-y-4 overflow-y-auto pr-1" role="listbox" aria-label={t('Results', 'परिणाम')}>
        {(['route', 'guided'] as const).map((group) => {
          const groupRows = group === 'route' ? routeRows : guidedRows;
          if (groupRows.length === 0) return null;
          return (
            <div key={group}>
              <p className="sci-label mb-1.5 px-1">{group === 'route' ? t('Pages', 'पृष्ठ') : t('Guided investigations', 'निर्देशित जाँचें')}</p>
              <ul className="space-y-1">
                {groupRows.map((row) => {
                  const index = rows.indexOf(row);
                  const Icon = row.icon;
                  return (
                    <li key={row.key} role="option" aria-selected={index === activeIndex} id={`palette-row-${index}`}>
                      <button
                        type="button"
                        className={classNames(
                          'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors',
                          index === activeIndex ? 'bg-canvas text-ink shadow-[var(--shadow-neu-inset)]' : 'text-ink-soft hover:bg-canvas/60',
                        )}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => runRow(row)}
                      >
                        <Icon size={16} aria-hidden="true" className="shrink-0 text-accent" />
                        <span className="min-w-0 flex-1 font-medium">{row.label}</span>
                        <span className="hidden shrink-0 text-[0.66rem] text-ink-soft sm:inline">{row.hint}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        {rows.length === 0 ? (
          <p className="rounded-xl border border-line/70 bg-surface-2 px-4 py-4 text-sm text-ink-soft">
            {t('No page or guided investigation matches that search.', 'उस खोज से कोई पृष्ठ या निर्देशित जाँच मेल नहीं खाती।')}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ------------------------------ Navigation ------------------------------- */

function NavGroups({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { t } = useUi();
  return (
    <nav aria-label={t('Primary navigation', 'मुख्य नेविगेशन')} className="scroll-area min-h-0 flex-1 overflow-y-auto px-3 pb-4">
      {NAV_GROUPS.map((group, groupIndex) => (
        <div key={group.id} className={classNames(groupIndex > 0 && 'mt-4 border-t border-line/55 pt-4')}>
          {collapsed ? (
            <span className="sr-only">{t(group.en, group.hi)}</span>
          ) : (
            <p className="sci-label mb-1.5 px-2.5 text-[0.62rem]">{t(group.en, group.hi)}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={classNames('rail-link', collapsed && 'justify-center !px-0')}
                    onClick={onNavigate}
                  >
                    <Icon size={18} aria-hidden="true" className="shrink-0" />
                    <span className={collapsed ? 'sr-only' : 'truncate'}>{t(item.en, item.hi)}</span>
                    {collapsed ? (
                      <span className="rail-tooltip" aria-hidden="true">
                        {t(item.en, item.hi)}
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Drawer({
  open,
  onClose,
  children,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  label: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] lg:hidden no-print" role="dialog" aria-modal="true" aria-label={label}>
      <div className="absolute inset-0 bg-[#060c14]/55 backdrop-blur-[3px]" onClick={onClose} />
      <aside className="absolute inset-y-0 left-0 flex w-[18rem] max-w-[88vw] flex-col border-r border-white/50 bg-surface shadow-2xl">
        <button
          type="button"
          className="btn btn-ghost btn-icon absolute right-3 top-3.5 z-10"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={18} aria-hidden="true" />
        </button>
        {children}
      </aside>
    </div>
  );
}

function DrawerContent({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pb-3 pt-4">
        <NavLink to="/" onClick={onNavigate} aria-label="ASTRION home" className="inline-flex rounded-lg">
          <BrandMark />
        </NavLink>
      </div>
      <NavGroups onNavigate={onNavigate} />
      <div className="border-t border-line/55 px-4 py-3">
        <DataStatusChip />
      </div>
    </div>
  );
}

/* -------------------------- Theme + NASA controls ------------------------- */
function ThemeToggle({ darkChrome = false }: { darkChrome?: boolean }) {
  const theme = usePreferences((s) => s.theme);
  const setTheme = usePreferences((s) => s.setTheme);
  const dark = theme === 'dark';
  return (
    <button type="button" className={classNames('inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[0.76rem] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent', darkChrome ? 'border-white/15 text-white/85 hover:bg-white/[0.08]' : 'border-line text-ink-soft hover:bg-surface-2')} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`} aria-pressed={dark} title={`${dark ? 'Dark' : 'Light'} theme`}>
      {dark ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
      <span className="hidden sm:inline">{dark ? 'Dark' : 'Light'}</span>
    </button>
  );
}

function NasaLiveControl({ darkChrome = false }: { darkChrome?: boolean }) {
  const enabled = useNasaLiveStore((state) => state.enabled);
  const loading = useNasaLiveStore((state) => state.loading);
  const snapshot = useNasaLiveStore((state) => state.snapshot);
  const error = useNasaLiveStore((state) => state.error);
  const setEnabled = useNasaLiveStore((state) => state.setEnabled);
  const refresh = useNasaLiveStore((state) => state.refresh);
  const [open, setOpen] = useState(false);
  const controlRef = useRef<HTMLDivElement>(null);

  // Dismiss the status panel when the user interacts anywhere outside it.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !controlRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const successful = snapshot?.sources.filter((source) => source.ok).length ?? 0;
  const total = snapshot?.sources.length ?? 3;
  const stale = !!snapshot && Date.now() - Date.parse(snapshot.retrievedAt) > 30 * 60_000;
  const hasPartialErrors = !!snapshot?.sources.some((source) => !!source.error);
  const theme = usePreferences((s) => s.theme);
  const darkSurface = darkChrome || theme === 'dark';
  const status = !enabled ? 'OFF' : loading && !snapshot ? 'CONNECTING' : error && !successful ? 'ERROR' : loading ? 'UPDATING' : error && successful ? 'STALE' : stale ? 'STALE' : successful < total || hasPartialErrors ? 'PARTIAL' : 'CONNECTED';
  const statusColor =
    status === 'CONNECTED'
      ? darkSurface
        ? 'text-emerald-300'
        : 'text-emerald-700'
      : status === 'PARTIAL' || status === 'ERROR' || status === 'STALE'
        ? darkSurface
          ? 'text-amber-300'
          : 'text-warn-ink'
        : darkSurface
          ? 'text-white/65'
          : 'text-ink-soft';
  const dotColor = enabled && successful ? (darkSurface ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]' : 'bg-emerald-600') : darkSurface ? 'bg-white/35' : 'bg-ink-soft/45';
  const lastFetched = snapshot ? new Date(snapshot.retrievedAt).toLocaleString() : 'Not fetched yet';
  return (
    <div ref={controlRef} className="relative z-10 shrink-0">
      <button type="button" className={classNames('inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[0.72rem] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent', darkChrome ? 'border-white/15 text-white/85 hover:bg-white/[0.08]' : 'border-line text-ink hover:bg-surface-2')} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((value) => !value)} title="NASA live data controls">
        <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
        <span className="hidden md:inline">LIVE NASA DATA</span><span className="md:hidden">NASA</span>
        <span className={`mono text-[0.6rem] ${statusColor}`}>{status}</span>
      </button>
      {open ? <div role="dialog" aria-label="NASA live data status" className="absolute right-0 top-[calc(100%+0.65rem)] z-[80] max-h-[min(75vh,42rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-white/12 bg-[#0c1522]/96 p-4 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold tracking-[.12em]">NASA DATA CONNECTION</p><p className="mt-1 text-[0.7rem] text-white/55">Public feeds · latest available records</p></div><button type="button" className="rounded-md px-2 py-1 text-xs text-white/60 hover:bg-white/10" onClick={() => setOpen(false)}>Close</button></div>
        <div className="mt-3 flex min-h-[4.25rem] items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-5">Live data requests</p>
            <p className="mt-0.5 text-[0.68rem] leading-4 text-white/55">Refreshes every 15 minutes while ON</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Enable live NASA data requests"
            aria-checked={enabled}
            data-state={enabled ? 'checked' : 'unchecked'}
            dir="ltr"
            onClick={() => setEnabled(!enabled)}
            className={`relative isolate inline-flex h-6 w-11 shrink-0 items-center justify-start overflow-hidden rounded-full border border-transparent p-0 transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1522] ${enabled ? 'bg-emerald-500' : 'bg-white/25'}`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1 top-1/2 block h-4 w-4 -translate-y-1/2 rounded-full bg-white shadow-sm transition-[left] duration-200 ease-out"
              style={{ left: enabled ? '1.625rem' : '0.25rem' }}
            />
          </button>
        </div>
        <div className="mt-3 space-y-2">{(snapshot?.sources ?? [{ id: 'EONET', ok: false, count: 0 }, { id: 'EPIC', ok: false, count: 0 }, { id: 'DONKI', ok: false, count: 0 }]).map((source) => <div key={source.id} className="flex items-center justify-between text-xs"><span className="text-white/75">{source.id === 'DONKI' ? 'CCMC DONKI · Space weather' : source.id === 'EONET' ? 'NASA EONET · Earth events' : 'NASA EPIC · Earth imagery'}</span><span className={source.ok ? 'text-emerald-300' : 'text-white/45'}>{source.ok ? `${source.count} records${source.error ? ' · partial' : ''} · ${source.retrievedAt ? new Date(source.retrievedAt).toLocaleTimeString() : 'updated'}` : source.count > 0 ? `Stale cache · ${source.count} records` : 'Unavailable'}</span></div>)}</div>
        {snapshot?.epic ? <div className="mt-3 overflow-hidden rounded-xl border border-white/10"><img src={snapshot.epic.imageUrl} alt="Latest DSCOVR EPIC Earth image" className="aspect-video w-full object-cover" loading="lazy"/><div className="p-2"><p className="text-[0.68rem] text-white/75">{snapshot.epic.caption}</p><p className="mt-1 text-[0.62rem] text-white/45">Captured: {new Date(snapshot.epic.date).toLocaleString()} · {snapshot.epic.instrument}</p></div></div> : null}
        {snapshot && (snapshot.events.length > 0 || snapshot.spaceWeather.length > 0) ? <div className="mt-3 space-y-3"><div><p className="mb-1 text-[0.62rem] font-bold tracking-[.12em] text-white/50">LATEST EARTH EVENTS</p>{snapshot.events.slice(0, 3).map((event) => <a key={event.id} href={event.sourceUrl} target="_blank" rel="noreferrer" className="mb-1 block rounded-lg bg-white/[0.04] p-2 hover:bg-white/[0.08]"><span className="block text-[0.7rem] font-semibold text-white/85">{event.title}</span><span className="text-[0.6rem] text-white/45">{event.category} · {event.date ? new Date(event.date).toLocaleString() : 'Date not supplied'}{event.latitude !== null && event.longitude !== null ? ` · ${event.latitude.toFixed(2)}°, ${event.longitude.toFixed(2)}°` : ''}</span></a>)}{snapshot.events.length === 0 ? <p className="text-[0.65rem] text-white/45">No open events returned by EONET.</p> : null}</div><div><p className="mb-1 text-[0.62rem] font-bold tracking-[.12em] text-white/50">LATEST SPACE WEATHER</p>{snapshot.spaceWeather.slice(0, 3).map((event) => <div key={event.id} className="mb-1 rounded-lg bg-white/[0.04] p-2"><span className="block text-[0.7rem] font-semibold text-white/85">{event.type}</span><span className="text-[0.6rem] text-white/45">{event.time} · {event.detail}</span></div>)}{snapshot.spaceWeather.length === 0 ? <p className="text-[0.65rem] text-white/45">No DONKI records returned for the selected date window.</p> : null}</div></div> : null}
        {error ? <p role="alert" className="mt-3 rounded-lg bg-amber-400/10 p-2 text-[0.68rem] text-amber-200">{error}</p> : null}
        <div className="mt-3 flex items-center justify-between gap-2"><span className="text-[0.62rem] text-white/45">Last fetched: {lastFetched}</span><button type="button" disabled={!enabled || loading} onClick={() => void refresh()} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white/85 disabled:opacity-40"><RefreshCw size={12} className={loading ? 'spin' : ''}/> Refresh</button></div>
        <p className="mt-3 border-t border-white/10 pt-2 text-[0.62rem] leading-relaxed text-white/40">Sources: <a className="underline" href="https://eonet.gsfc.nasa.gov/docs/v3" target="_blank" rel="noreferrer">EONET</a> · <a className="underline" href="https://epic.gsfc.nasa.gov/about/api" target="_blank" rel="noreferrer">EPIC</a> · <a className="underline" href="https://ccmc.gsfc.nasa.gov/tools/DONKI/" target="_blank" rel="noreferrer">DONKI</a></p>
      </div> : null}
    </div>
  );
}

/* ----------------------------- Landing top bar --------------------------- */

function LandingTopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { t, language } = useUi();
  const setLanguage = usePreferences((s) => s.setLanguage);
  const [scrolled, setScrolled] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!resourcesOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!resourcesRef.current?.contains(event.target as Node)) setResourcesOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResourcesOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [resourcesOpen]);

  const scrollToExplore = () => {
    document.getElementById('explore-earth')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="landing-topbar no-print" data-scrolled={scrolled}>
      <div className="mx-auto flex h-[4.25rem] max-w-[90rem] items-center gap-4 px-4 sm:px-6 lg:px-10">
        <NavLink to="/" aria-label="ASTRION home" className="shrink-0 rounded-lg">
          <BrandMark tone="dark" />
        </NavLink>

        <nav aria-label={t('Landing navigation', 'लैंडिंग नेविगेशन')} className="ml-auto hidden items-center gap-7 xl:flex">
          <button type="button" className="landing-link" onClick={scrollToExplore}>
            {t('Explore', 'अन्वेषण')}
          </button>
          <NavLink to="/climate" className="landing-link">
            {t('Climate', 'जलवायु')}
          </NavLink>
          <NavLink to="/space" className="landing-link">
            {t('Space', 'अंतरिक्ष')}
          </NavLink>
          <NavLink to="/investigations" className="landing-link">
            {t('Investigations', 'जाँचें')}
          </NavLink>
          <div ref={resourcesRef} className="relative">
            <button
              type="button"
              className="landing-link gap-1"
              aria-expanded={resourcesOpen}
              aria-haspopup="true"
              onClick={() => setResourcesOpen((open) => !open)}
            >
              {t('Resources', 'संसाधन')}
              <ChevronDown size={14} aria-hidden="true" className={classNames('transition-transform duration-150', resourcesOpen && 'rotate-180')} />
            </button>
            {resourcesOpen ? (
              <div className="absolute right-0 top-[calc(100%+0.65rem)] w-60 rounded-2xl border border-white/10 bg-[#0c1522]/95 p-2 shadow-[0_24px_50px_-18px_rgba(0,0,0,0.75)] backdrop-blur-xl">
                {RESOURCE_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setResourcesOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-cosmos-ink/80 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    {t(link.en, link.hi)}
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/12 px-2.5 text-[0.78rem] font-semibold text-white/80 transition-colors hover:bg-white/[0.08] hover:text-white"
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            aria-label={t('Switch language to Hindi', 'भाषा अंग्रेज़ी में बदलें')}
          >
            <Languages size={14} aria-hidden="true" />
            {language === 'en' ? 'हिंदी' : 'English'}
          </button>
          <ThemeToggle darkChrome />
          <NasaLiveControl darkChrome />
          <NavLink to="/dashboard" className="btn btn-glow btn-sm !h-9 !min-h-9 !py-0 hidden sm:inline-flex">
            {t('Enter Workspace', 'वर्कस्पेस खोलें')}
          </NavLink>
          <button
            type="button"
            className="btn btn-on-dark btn-icon xl:hidden"
            onClick={onOpenMenu}
            aria-label="Open menu"
          >
            <Menu size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

/* --------------------------------- Shell --------------------------------- */

function currentPageLabel(pathname: string): { en: string; hi: string } {
  if (pathname === '/') return { en: 'Home', hi: 'होम' };
  const item = FLAT_NAV.find((nav) => pathname === nav.to || pathname.startsWith(`${nav.to}/`));
  return item ? { en: item.en, hi: item.hi } : { en: 'Not found', hi: 'नहीं मिला' };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, language } = useUi();
  const setLanguage = usePreferences((s) => s.setLanguage);
  const collapsed = useNavigation((s) => s.collapsed);
  const toggleCollapsed = useNavigation((s) => s.toggleCollapsed);
  const online = useOnlineStatus();
  const location = useLocation();
  const [curtainActive, setCurtainActive] = useState(false);
  const previousPath = useRef(location.pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isLanding = location.pathname === '/';

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    const reduced = usePreferences.getState().motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { setCurtainActive(false); return; }
    setCurtainActive(true);
    const timer = window.setTimeout(() => setCurtainActive(false), 2100);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const skipLink = (
    <a
      href="#main-content"
      onClick={(event) => {
        // HashRouter owns the URL hash, so jump focus with the keyboard instead of changing it.
        event.preventDefault();
        const main = document.getElementById('main-content');
        if (main) {
          main.focus();
          main.scrollIntoView({ block: 'start' });
        }
      }}
      className="sr-only z-[100] rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
    >
      {t('Skip to main content', 'मुख्य सामग्री पर जाएँ')}
    </a>
  );

  if (isLanding) {
    return (
      <div className="min-h-screen bg-cosmos">
        {skipLink}
        {curtainActive ? <div className="astrion-transition" aria-hidden="true"><div className="astrion-curtain-main"/><div className="astrion-curtain-trail"/><div className="astrion-page-reveal"><span className="astrion-transition-mark">ASTRION</span><span className="astrion-transition-title">{t(currentPageLabel(location.pathname).en, currentPageLabel(location.pathname).hi)}</span><span className="astrion-transition-subtitle">EARTH & SPACE OBSERVATORY</span></div></div> : null}
        <LandingTopBar onOpenMenu={() => setDrawerOpen(true)} />
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} label={t('Navigation menu', 'नेविगेशन मेन्यू')}>
          <DrawerContent onNavigate={() => setDrawerOpen(false)} />
        </Drawer>
        <main id="main-content" tabIndex={-1} className="w-full outline-none">
          {children}
        </main>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    );
  }

  const railWidth = collapsed ? 76 : 228;
  const page = currentPageLabel(location.pathname);
  const shellStyle = { '--rail-w': `${railWidth}px` } as CSSProperties;

  return (
    <div className="min-h-screen" style={shellStyle}>
      {skipLink}
      {curtainActive ? <div className="astrion-transition" aria-hidden="true"><div className="astrion-curtain-main"/><div className="astrion-curtain-trail"/><div className="astrion-page-reveal"><span className="astrion-transition-mark">ASTRION</span><span className="astrion-transition-title">{t(page.en, page.hi)}</span><span className="astrion-transition-subtitle">EARTH & SPACE OBSERVATORY</span></div></div> : null}

      {/* Desktop icon rail */}
      <aside
        className={classNames(
          'rail-shell fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-white/60 bg-surface/92 backdrop-blur-md lg:flex no-print',
          collapsed ? 'w-[76px]' : 'w-[228px]',
        )}
        aria-label={t('Workspace sidebar', 'वर्कस्पेस साइडबार')}
        data-collapsed={collapsed}
      >
        <div className={classNames('flex h-16 items-center border-b border-line/45 px-4', collapsed && 'justify-center px-0')}>
          <NavLink to="/" aria-label="ASTRION home" className="inline-flex rounded-lg">
            <BrandMark compact={collapsed} />
          </NavLink>
        </div>
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <NavGroups collapsed={collapsed} />
        </div>
        <div className={classNames('border-t border-line/45 p-3', collapsed && 'flex justify-center')}>
          <button
            type="button"
            className={classNames('btn btn-secondary btn-sm w-full', collapsed ? '!w-10 !px-0' : 'justify-between')}
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('Expand navigation rail', 'नेविगेशन रेल खोलें') : t('Collapse navigation rail', 'नेविगेशन रेल समेटें')}
            aria-expanded={!collapsed}
            title={collapsed ? t('Expand navigation', 'नेविगेशन खोलें') : t('Collapse navigation', 'नेविगेशन समेटें')}
            data-testid="rail-toggle"
          >
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
            {collapsed ? null : <span>{t('Collapse rail', 'रेल समेटें')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} label={t('Navigation menu', 'नेविगेशन मेन्यू')}>
        <DrawerContent onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <div className="min-h-screen transition-[padding] duration-200 lg:pl-[var(--rail-w)]">
        {/* Compact toolbar */}
        <header className="sticky top-0 z-30 border-b border-white/60 bg-canvas/85 backdrop-blur-md no-print">
          <div className="flex h-14 items-center gap-2 px-3 sm:px-5 lg:px-7">
            <button
              type="button"
              className="btn btn-ghost btn-icon lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} aria-hidden="true" />
            </button>
            <p className="min-w-0 truncate text-[0.82rem] font-semibold text-ink">
              <span className="text-ink-soft">{t('ASTRION', 'ASTRION')}</span>
              <span className="mx-2 text-line">/</span>
              {t(page.en, page.hi)}
            </p>

            <button
              type="button"
              className="surface-inset ml-auto flex h-9 w-9 min-w-0 shrink-0 items-center justify-center gap-2 px-0 text-left text-[0.8rem] text-ink-soft sm:w-auto sm:max-w-xs sm:flex-1 sm:justify-start sm:px-3"
              onClick={() => setPaletteOpen(true)}
              aria-label={t('Search pages and guided investigations', 'पृष्ठ और निर्देशित जाँचें खोजें')}
              data-testid="open-search"
            >
              <Search size={15} aria-hidden="true" className="shrink-0" />
              <span className="hidden truncate sm:inline">{t('Search…', 'खोजें…')}</span>
              <kbd className="mono ml-auto hidden rounded-md border border-line/70 bg-surface px-1.5 py-0.5 text-[0.62rem] text-ink-soft sm:inline">⌘K</kbd>
            </button>

            <span className="hidden lg:inline-flex">
              <DataStatusChip />
            </span>

            {!online ? (
              <span className="badge hidden bg-warn-soft text-warn-ink md:inline-flex lg:hidden" role="status">
                <WifiOff size={12} aria-hidden="true" />
                {t('Offline', 'ऑफ़लाइन')}
              </span>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary btn-sm shrink-0 gap-1.5 whitespace-nowrap"
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              aria-label={t('Switch language to Hindi', 'भाषा अंग्रेज़ी में बदलें')}
              title={t('Switch language', 'भाषा बदलें')}
            >
              <Languages size={14} aria-hidden="true" />
              <span className="hidden sm:inline">{language === 'en' ? 'हिंदी' : 'English'}</span>
              <span className="sm:hidden">{language === 'en' ? 'हि' : 'EN'}</span>
            </button>
            <ThemeToggle />
            <NasaLiveControl />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[88rem] px-3 py-5 outline-none sm:px-5 sm:py-7 lg:px-7">
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/** Minimal landing footer — sources and product links only, no promotional copy. */
export function Footer() {
  const { t } = useUi();
  return (
    <footer className="border-t border-white/10 bg-cosmos px-5 py-8 text-cosmos-soft sm:px-8 no-print">
      <div className="mx-auto flex max-w-[82rem] flex-col gap-4 text-xs leading-relaxed md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-semibold tracking-[0.16em] text-cosmos-ink">ASTRION</p>
          <p className="mt-1 max-w-2xl">
            {t(
              'Climate: Open-Meteo Historical Weather API (ERA5 reanalysis), modified Copernicus Climate Change Service information. Exoplanets: NASA Exoplanet Archive PSCompPars. No endorsement by Open-Meteo, ECMWF, Caltech or NASA is implied.',
              'जलवायु: Open-Meteo ऐतिहासिक मौसम API (ERA5 पुनर्विश्लेषण), संशोधित Copernicus Climate Change Service जानकारी। बाह्यग्रह: NASA Exoplanet Archive PSCompPars। Open-Meteo, ECMWF, Caltech या NASA का समर्थन निहित नहीं है।',
            )}
          </p>
        </div>
        <nav aria-label={t('Footer links', 'फुटर लिंक')} className="flex flex-wrap gap-x-5 gap-y-2">
          <NavLink to="/sources" className="hover:text-white">
            {t('Sources & methods', 'स्रोत और विधियाँ')}
          </NavLink>
          <NavLink to="/about" className="hover:text-white">
            {t('About', 'परिचय')}
          </NavLink>
          <NavLink to="/datasets" className="hover:text-white">
            {t('Datasets', 'डेटासेट')}
          </NavLink>
          <NavLink to="/dashboard" className="hover:text-white">
            {t('Workspace', 'वर्कस्पेस')}
          </NavLink>
        </nav>
      </div>
    </footer>
  );
}
