/** Datasets — snapshot library, filterable data explorer, quality checks, exports and local CSV import. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Papa from 'papaparse';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Database,
  Download,
  FileSpreadsheet,
  Info,
  Orbit,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CityDaily, Exoplanet } from '../types';
import { usePageTitle, useUi } from '../app/hooks';
import { useDataStore } from '../app/store';
import { aggregateAnnual, availableYears } from '../engine/statistics/climate';
import { methodCounts, summarizeCatalogue } from '../engine/space/exoplanets';
import { dataUrl } from '../services/data/dataUrls';
import { Callout, ErrorState, LoadingBlock } from '../components/ui';
import { downloadText } from '../utils/download';
import { classNames, formatCount, formatDateTimeUtc, formatNumber } from '../utils/format';
import { localCityName } from '../engine/explanations/helpers';

interface ImportedCsv {
  filename: string;
  columns: string[];
  rows: Record<string, string>[];
  totalRows: number;
  errors: { row: number; message: string }[];
  truncated: boolean;
}

const MAX_PREVIEW_ROWS = 2000;
const PAGE_SIZE = 10;

function csvEscape(cell: string | number | null): string {
  const s = cell === null ? '' : String(cell);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/* ------------------------------ Data explorer ----------------------------- */

interface ClimateRow {
  cityId: string;
  cityName: string;
  year: number;
  meanTemp: number | null;
  precipTotal: number | null;
  rainyDays: number | null;
  complete: boolean;
}

type ExplorerMode = 'climate' | 'exoplanets';
type ClimateSort = 'year-desc' | 'temp-desc' | 'rain-desc' | 'city';
type PlanetSort = 'name' | 'radius-desc' | 'period-asc' | 'year-desc';

function DataExplorer({ cities, dates, planets }: { cities: CityDaily[]; dates: readonly string[]; planets: Exoplanet[] }) {
  const { t, language } = useUi();
  const [mode, setMode] = useState<ExplorerMode>('climate');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [climateSort, setClimateSort] = useState<ClimateSort>('year-desc');
  const [planetSort, setPlanetSort] = useState<PlanetSort>('radius-desc');
  const [units, setUnits] = useState<'metric' | 'alternate'>('metric');

  useEffect(() => {
    setPage(0);
  }, [mode, filter, climateSort, planetSort, units]);

  const climateRows = useMemo<ClimateRow[]>(() => {
    const years = availableYears(dates);
    const first = years[0];
    const last = years[years.length - 1];
    const rows: ClimateRow[] = [];
    for (const city of cities) {
      for (const r of aggregateAnnual(city, dates, first, last)) {
        rows.push({
          cityId: city.id,
          cityName: localCityName(city.id, city.name, language),
          year: r.year,
          meanTemp: r.tempComplete ? r.meanTemp : null,
          precipTotal: r.precipComplete ? r.precipTotal : null,
          rainyDays: r.precipComplete ? r.rainyDays : null,
          complete: r.tempComplete && r.precipComplete,
        });
      }
    }
    return rows;
  }, [cities, dates, language]);

  const q = filter.trim().toLowerCase();

  const filteredClimate = useMemo(() => {
    const base = q ? climateRows.filter((r) => `${r.cityName} ${r.cityId} ${r.year}`.toLowerCase().includes(q)) : climateRows;
    const sorted = [...base];
    if (climateSort === 'year-desc') sorted.sort((a, b) => b.year - a.year || a.cityName.localeCompare(b.cityName));
    else if (climateSort === 'temp-desc') sorted.sort((a, b) => (b.meanTemp ?? -Infinity) - (a.meanTemp ?? -Infinity));
    else if (climateSort === 'rain-desc') sorted.sort((a, b) => (b.precipTotal ?? -Infinity) - (a.precipTotal ?? -Infinity));
    else sorted.sort((a, b) => a.cityName.localeCompare(b.cityName) || b.year - a.year);
    return sorted;
  }, [climateRows, q, climateSort]);

  const filteredPlanets = useMemo(() => {
    const base = q
      ? planets.filter((p) => `${p.name} ${p.host} ${p.method ?? ''} ${p.year ?? ''}`.toLowerCase().includes(q))
      : planets;
    const sorted = [...base];
    if (planetSort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (planetSort === 'radius-desc') sorted.sort((a, b) => (b.radius ?? -Infinity) - (a.radius ?? -Infinity));
    else if (planetSort === 'period-asc') sorted.sort((a, b) => (a.period ?? Infinity) - (b.period ?? Infinity));
    else sorted.sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity) || a.name.localeCompare(b.name));
    return sorted;
  }, [planets, q, planetSort]);

  const totalRows = mode === 'climate' ? filteredClimate.length : filteredPlanets.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * PAGE_SIZE;

  const climatePage = filteredClimate.slice(start, start + PAGE_SIZE);
  const planetPage = filteredPlanets.slice(start, start + PAGE_SIZE);

  const missingClimate = filteredClimate.filter((r) => !r.complete || r.meanTemp === null || r.precipTotal === null).length;
  const missingPlanets = filteredPlanets.filter((p) => p.radius === null || p.period === null || p.mass === null || p.eqTemp === null).length;

  const tempUnit = units === 'metric' ? '°C' : '°F';
  const rainUnit = units === 'metric' ? 'mm' : 'in';
  const fmtTemp = (v: number | null) => {
    if (v === null) return '—';
    return formatNumber(units === 'metric' ? v : (v * 9) / 5 + 32, 2);
  };
  const fmtRain = (v: number | null) => {
    if (v === null) return '—';
    return units === 'metric' ? formatNumber(v, 1) : formatNumber(v / 25.4, 2);
  };

  const radiusUnit = units === 'metric' ? 'R⊕' : 'R_J';
  const fmtRadius = (v: number | null) => {
    if (v === null) return '—';
    return formatNumber(units === 'metric' ? v : v / 11.209, units === 'metric' ? 2 : 3);
  };
  const periodUnit = units === 'metric' ? 'days' : 'yr';
  const fmtPeriod = (v: number | null) => {
    if (v === null) return '—';
    return formatNumber(units === 'metric' ? v : v / 365.256, units === 'metric' ? (v < 100 ? 2 : 1) : 2);
  };

  return (
    <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="explorer-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="explorer-heading" className="flex items-center gap-2 text-base font-bold text-ink">
            <Database size={17} className="text-accent" aria-hidden="true" />
            {t('Data explorer', 'डेटा एक्सप्लोरर')}
          </h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            {t('Filter, sort, switch units and page through the bundled values. Blank cells stay “—” when a value is not reported.', 'बंडल मान छाँटिए, क्रमबद्ध कीजिए, इकाई बदलिए और पृष्ठ बदलिए। अनुपलब्ध मान “—” ही रहते हैं।')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex rounded-xl border border-line/60 bg-surface-2 p-0.5" role="group" aria-label={t('Data explorer dataset', 'डेटा एक्सप्लोरर डेटासेट')}>
            {(['climate', 'exoplanets'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={classNames(
                  'rounded-lg px-2.5 py-1 text-[0.7rem] font-semibold transition-colors',
                  mode === m ? 'bg-surface text-ink shadow-[var(--shadow-neu-sm)]' : 'text-ink-soft hover:text-ink',
                )}
              >
                {m === 'climate' ? t('Climate', 'जलवायु') : t('Exoplanets', 'बाह्यग्रह')}
              </button>
            ))}
          </div>
          <div className="flex rounded-xl border border-line/60 bg-surface-2 p-0.5" role="group" aria-label={t('Display units', 'प्रदर्शन इकाइयाँ')}>
            <button
              type="button"
              aria-pressed={units === 'metric'}
              onClick={() => setUnits('metric')}
              className={classNames('rounded-lg px-2.5 py-1 text-[0.7rem] font-semibold', units === 'metric' ? 'bg-surface text-ink shadow-[var(--shadow-neu-sm)]' : 'text-ink-soft hover:text-ink')}
            >
              {mode === 'climate' ? '°C · mm' : 'R⊕ · days'}
            </button>
            <button
              type="button"
              aria-pressed={units === 'alternate'}
              onClick={() => setUnits('alternate')}
              className={classNames('rounded-lg px-2.5 py-1 text-[0.7rem] font-semibold', units === 'alternate' ? 'bg-surface text-ink shadow-[var(--shadow-neu-sm)]' : 'text-ink-soft hover:text-ink')}
            >
              {mode === 'climate' ? '°F · in' : 'R_J · yr'}
            </button>
          </div>
        </div>
      </div>

      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[10rem] flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input
            type="search"
            className="input !py-1.5 !pl-8 text-xs"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={mode === 'climate' ? t('Filter by city or year…', 'शहर या वर्ष से छाँटें…') : t('Filter by planet, host star or method…', 'ग्रह, तारा या विधि से छाँटें…')}
            aria-label={mode === 'climate' ? t('Filter climate rows', 'जलवायु पंक्तियाँ छाँटें') : t('Filter exoplanet rows', 'बाह्यग्रह पंक्तियाँ छाँटें')}
            data-testid="explorer-filter"
          />
        </div>
        <label className="flex items-center gap-1.5 text-[0.7rem] font-medium text-ink-soft">
          {t('Sort', 'क्रम')}
          {mode === 'climate' ? (
            <select className="select !py-1.5 text-xs" value={climateSort} onChange={(e) => setClimateSort(e.target.value as ClimateSort)} aria-label={t('Sort climate rows', 'जलवायु पंक्तियाँ क्रमबद्ध करें')}>
              <option value="year-desc">{t('Newest year first', 'नवीनतम वर्ष पहले')}</option>
              <option value="temp-desc">{t('Warmest mean temperature', 'सबसे गर्म औसत')}</option>
              <option value="rain-desc">{t('Wettest year', 'सबसे अधिक वर्षा')}</option>
              <option value="city">{t('City A–Z', 'शहर A–Z')}</option>
            </select>
          ) : (
            <select className="select !py-1.5 text-xs" value={planetSort} onChange={(e) => setPlanetSort(e.target.value as PlanetSort)} aria-label={t('Sort exoplanet rows', 'बाह्यग्रह पंक्तियाँ क्रमबद्ध करें')}>
              <option value="radius-desc">{t('Largest radius first', 'सबसे बड़ी त्रिज्या पहले')}</option>
              <option value="period-asc">{t('Shortest period first', 'सबसे छोटा काल पहले')}</option>
              <option value="year-desc">{t('Newest discovery first', 'नवीनतम खोज पहले')}</option>
              <option value="name">{t('Name A–Z', 'नाम A–Z')}</option>
            </select>
          )}
        </label>
        <span className="badge bg-surface-2 text-[0.66rem] text-ink-soft">
          {t(
            `${formatCount(totalRows)} rows · ${formatCount(mode === 'climate' ? missingClimate : missingPlanets)} with missing values`,
            `${formatCount(totalRows)} पंक्तियाँ · ${formatCount(mode === 'climate' ? missingClimate : missingPlanets)} में अनुपलब्ध मान`,
          )}
        </span>
      </div>

      <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Data explorer table (scrollable)', 'डेटा एक्सप्लोरर तालिका (स्क्रॉल करने योग्य)')}>
        {mode === 'climate' ? (
          <table className="table-sci" data-testid="explorer-table">
            <thead className="bg-surface-2">
              <tr>
                <th scope="col">{t('City', 'शहर')}</th>
                <th scope="col">{t('Year', 'वर्ष')}</th>
                <th scope="col">{t('Mean temperature', 'औसत तापमान')} ({tempUnit})</th>
                <th scope="col">{t('Rainfall total', 'वर्षा कुल')} ({rainUnit})</th>
                <th scope="col">{t('Rainy days', 'वर्षा दिवस')}</th>
                <th scope="col">{t('Completeness', 'पूर्णता')}</th>
              </tr>
            </thead>
            <tbody>
              {climatePage.map((r) => (
                <tr key={`${r.cityId}-${r.year}`}>
                  <th scope="row" className="text-left font-semibold">{r.cityName}</th>
                  <td className="mono">{r.year}</td>
                  <td className="mono">{fmtTemp(r.meanTemp)}</td>
                  <td className="mono">{fmtRain(r.precipTotal)}</td>
                  <td className="mono">{r.rainyDays !== null ? formatNumber(r.rainyDays, 0) : '—'}</td>
                  <td>
                    {r.complete ? (
                      <span className="badge bg-success-soft text-[0.62rem] text-[#0c5650]">{t('Complete', 'पूर्ण')}</span>
                    ) : (
                      <span className="badge border border-dashed border-warn/60 bg-warn-soft text-[0.62rem] text-warn-ink">{t('Missing days', 'अनुपलब्ध दिन')}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="table-sci" data-testid="explorer-table">
            <thead className="bg-surface-2">
              <tr>
                <th scope="col">{t('Planet', 'ग्रह')}</th>
                <th scope="col">{t('Host star', 'तारा')}</th>
                <th scope="col">{t('Radius', 'त्रिज्या')} ({radiusUnit})</th>
                <th scope="col">{t('Period', 'काल')} ({periodUnit})</th>
                <th scope="col">{t('Discovery year / method', 'खोज वर्ष / विधि')}</th>
                <th scope="col">{t('Missing fields', 'अनुपलब्ध क्षेत्र')}</th>
              </tr>
            </thead>
            <tbody>
              {planetPage.map((p) => {
                const missing = [p.radius, p.mass, p.period, p.eqTemp, p.distance].filter((v) => v === null).length;
                return (
                  <tr key={p.name}>
                    <th scope="row" className="max-w-[11rem] truncate text-left font-semibold" title={p.name}>{p.name}</th>
                    <td>{p.host}</td>
                    <td className="mono">{fmtRadius(p.radius)}</td>
                    <td className="mono">{fmtPeriod(p.period)}</td>
                    <td>
                      <span className="mono">{p.year ?? '—'}</span>
                      <span className="block text-[0.66rem] text-ink-soft">{p.method ?? '—'}</span>
                    </td>
                    <td>
                      {missing === 0 ? (
                        <span className="badge bg-success-soft text-[0.62rem] text-[#0c5650]">{t('None', 'कोई नहीं')}</span>
                      ) : (
                        <span className="badge border border-dashed border-line bg-surface-2 text-[0.62rem] text-ink-soft">{missing} / 5</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.68rem] text-ink-soft">
          {t(
            `Showing ${totalRows === 0 ? 0 : start + 1}–${Math.min(start + PAGE_SIZE, totalRows)} of ${formatCount(totalRows)}. Five missing fields are counted for exoplanets; missing values are never zero.`,
            `${formatCount(totalRows)} में से ${totalRows === 0 ? 0 : start + 1}–${Math.min(start + PAGE_SIZE, totalRows)} दिख रहे हैं। बाह्यग्रहों में पाँच अनुपलब्ध क्षेत्र गिने जाते हैं; अनुपलब्ध मान शून्य नहीं हैं।`,
          )}
        </p>
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label={t('Previous page', 'पिछला पृष्ठ')}>
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <span className="mono text-xs text-ink-soft">{safePage + 1} / {totalPages}</span>
          <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => setPage(Math.min(totalPages - 1, safePage + 1))} disabled={safePage >= totalPages - 1} aria-label={t('Next page', 'अगला पृष्ठ')}>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function DatasetsPage() {
  const { t, language } = useUi();
  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const climateError = useDataStore((s) => s.climateError);
  const exoplanetError = useDataStore((s) => s.exoplanetError);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const retryClimate = useDataStore((s) => s.retryClimate);
  const retryExoplanets = useDataStore((s) => s.retryExoplanets);

  const [imported, setImported] = useState<ImportedCsv | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  usePageTitle(t('Datasets', 'डेटासेट'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const exoSummary = useMemo(() => (exoplanets ? summarizeCatalogue(exoplanets.planets) : null), [exoplanets]);
  const exoMethods = useMemo(() => (exoplanets ? methodCounts(exoplanets.planets) : []), [exoplanets]);

  const onClimateSummaryCsv = () => {
    if (!climate) return;
    const header = ['city_id', 'city', 'state', 'year', 'days', 'mean_temp_c', 'mean_tmax_c', 'mean_tmin_c', 'rainfall_total_mm', 'rainy_days', 'temp_complete', 'precip_complete'];
    const rows: (string | number | null)[][] = [];
    const years = availableYears(climate.dates);
    const first = years[0];
    const last = years[years.length - 1];
    for (const city of climate.cities) {
      for (const r of aggregateAnnual(city, climate.dates, first, last)) {
        rows.push([city.id, city.name, city.state, r.year, r.days, r.meanTemp, r.meanTempMax, r.meanTempMin, r.precipTotal, r.rainyDays, String(r.tempComplete), String(r.precipComplete)]);
      }
    }
    downloadText('astrion-climate-annual-all-cities.csv', [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n'));
  };

  const onExoplanetCsv = () => {
    if (!exoplanets) return;
    const header = ['name', 'host', 'discovery_year', 'discovery_method', 'radius_rearth', 'radius_err_plus', 'radius_err_minus', 'mass_mearth', 'mass_provenance', 'orbital_period_days', 'distance_pc', 'insolation_searth', 'eq_temp_k', 'stellar_temp_k'];
    const rows = exoplanets.planets.map((p) => [p.name, p.host, p.year, p.method, p.radius, p.radiusErrPlus, p.radiusErrMinus, p.mass, p.massProvenance, p.period, p.distance, p.insolation, p.eqTemp, p.stellarTemp]);
    downloadText('astrion-exoplanets-snapshot.csv', [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n'));
  };

  const onImportFile = (file: File | undefined) => {
    setImportError(null);
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setImportError(t('That file is larger than 8 MB. Import a smaller CSV extract.', 'यह फ़ाइल 8 MB से बड़ी है। छोटा CSV अंश आयात कीजिए।'));
      return;
    }
    setImportBusy(true);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      preview: MAX_PREVIEW_ROWS + 1,
      complete: (results) => {
        const columns = (results.meta.fields ?? []).filter((c) => c.trim() !== '');
        const rows = results.data.filter((row) => Object.values(row).some((v) => v !== null && String(v).trim() !== ''));
        const errors = results.errors.slice(0, 8).map((e) => ({ row: typeof e.row === 'number' ? e.row + 2 : 0, message: e.message }));
        if (columns.length === 0) {
          setImportError(t('No header row was found. A valid CSV needs a first row of column names.', 'कोई हेडर पंक्ति नहीं मिली। वैध CSV में पहली पंक्ति स्तंभ नामों की होनी चाहिए।'));
          setImported(null);
        } else {
          setImported({
            filename: file.name,
            columns,
            rows: rows.slice(0, MAX_PREVIEW_ROWS),
            totalRows: rows.length,
            errors,
            truncated: results.data.length > MAX_PREVIEW_ROWS,
          });
        }
        setImportBusy(false);
      },
      error: (err) => {
        setImportError(err.message);
        setImported(null);
        setImportBusy(false);
      },
    });
  };

  const importedSummary = useMemo(() => {
    if (!imported) return [];
    return imported.columns.slice(0, 12).map((col) => {
      let missing = 0;
      let numeric = 0;
      let min = Infinity;
      let max = -Infinity;
      let sum = 0;
      for (const row of imported.rows) {
        const raw = row[col];
        const text = raw === undefined || raw === null ? '' : String(raw).trim();
        if (text === '') {
          missing += 1;
          continue;
        }
        const n = Number(text);
        if (Number.isFinite(n)) {
          numeric += 1;
          sum += n;
          if (n < min) min = n;
          if (n > max) max = n;
        }
      }
      const present = imported.rows.length - missing;
      return {
        col,
        missing,
        numeric,
        kind: present === 0 ? 'empty' : numeric === present ? 'numeric' : 'text',
        min: numeric > 0 ? min : null,
        max: numeric > 0 ? max : null,
        mean: numeric > 0 ? sum / numeric : null,
      };
    });
  }, [imported]);

  const loading = climateStatus === 'idle' || climateStatus === 'loading' || exoplanetStatus === 'idle' || exoplanetStatus === 'loading';

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Data library', 'डेटा पुस्तकालय')}</p>
          <h1 className="h-page text-ink">{t('Datasets', 'डेटासेट')}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
            {t(
              'Two bundled snapshots, their coverage and quality, exports, and a local CSV preview.',
              'दो बंडल स्नैपशॉट, उनका कवरेज और गुणवत्ता, निर्यात, और स्थानीय CSV झलक।',
            )}
          </p>
        </div>
        <div className="hidden gap-1.5 sm:flex">
          <Link to="/sources" className="btn btn-ghost btn-sm">{t('Methods', 'विधियाँ')}</Link>
          <Link to="/learn" className="btn btn-ghost btn-sm">{t('Glossary', 'शब्दावली')}</Link>
        </div>
      </header>

      {loading ? <LoadingBlock label={t('Loading dataset details…', 'डेटासेट विवरण लोड हो रहे हैं…')} /> : null}

      {climate && exoplanets && exoSummary ? (
        <section className="mb-4 grid grid-cols-2 gap-2.5 xl:grid-cols-4" aria-label={t('Snapshot at a glance', 'स्नैपशॉट एक नज़र में')}>
          {[
            {
              label: t('Bundled climate records', 'बंडल जलवायु रिकॉर्ड'),
              value: formatCount(climate.dates.length * climate.cities.length),
              hint: t('12,784 days × 8 cities · 0 missing days', '12,784 दिन × 8 शहर · 0 अनुपलब्ध दिन'),
              tone: 'text-accent-strong',
            },
            {
              label: t('Exoplanet rows', 'बाह्यग्रह पंक्तियाँ'),
              value: formatCount(exoSummary.total),
              hint: t('Unique names · nulls preserved, never zero', 'अद्वितीय नाम · null सुरक्षित, शून्य कभी नहीं'),
              tone: 'text-accent-2',
            },
            {
              label: t('Latest snapshot retrieval', 'नवीनतम स्नैपशॉट प्राप्ति'),
              value: formatDateTimeUtc(exoplanets.retrieval.retrievedAt).split(',')[0] ?? '—',
              hint: t('Fixed snapshots — not real-time feeds', 'स्थिर स्नैपशॉट — रीयल-टाइम फ़ीड नहीं'),
              tone: 'text-ink',
            },
            {
              label: t('Outbound services', 'बाहरी सेवाएँ'),
              value: t('3 optional', '3 वैकल्पिक'),
              hint: t('Live range, current weather, opt-in ISS tracker', 'लाइव अवधि, वर्तमान मौसम, ऑप्ट-इन ISS ट्रैकर'),
              tone: 'text-warn',
            },
          ].map((tile) => (
            <div key={tile.label} className="card min-w-0 p-3.5">
              <p className="text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-ink-soft">{tile.label}</p>
              <p className={`mono mt-1 truncate text-lg font-semibold leading-tight sm:text-xl ${tile.tone}`}>{tile.value}</p>
              <p className="mt-1 text-[0.7rem] leading-snug text-ink-soft">{tile.hint}</p>
            </div>
          ))}
        </section>
      ) : null}

      {/* Dataset library grid */}
      <section className="mb-4 grid gap-3 xl:grid-cols-2" aria-label={t('Dataset library', 'डेटासेट पुस्तकालय')}>
        {/* Climate dataset */}
        <article className="card min-w-0 p-4" aria-labelledby="climate-dataset-heading">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="climate-dataset-heading" className="flex items-center gap-2 text-base font-bold text-ink">
              <CloudSun size={18} className="text-accent" aria-hidden="true" />
              {t('Climate snapshot · ERA5', 'जलवायु स्नैपशॉट · ERA5')}
            </h2>
            <span className="badge bg-success-soft text-[0.64rem] text-[#0c5650]">Open-Meteo · CC BY 4.0</span>
          </div>
          {climateStatus === 'error' ? (
            <ErrorState message={climateError ?? t('Unknown error', 'अज्ञात त्रुटि')} onRetry={() => void retryClimate()} />
          ) : climate ? (
            <>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                {t(
                  'Open-Meteo Historical Weather API (ERA5 reanalysis): 8 Indian cities, 1 Jan 1991 – 31 Dec 2025, daily tmean, tmax, tmin and precipitation sum at the grid cell nearest each city centre.',
                  'Open-Meteo ऐतिहासिक मौसम API (ERA5 पुनर्विश्लेषण): 8 भारतीय शहर, 1 जनवरी 1991 – 31 दिसंबर 2025, हर शहर केंद्र के निकटतम ग्रिड सेल पर दैनिक tmean, tmax, tmin और वर्षा योग।',
                )}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [t('Cities', 'शहर'), formatCount(climate.cities.length)],
                  [t('Days per city', 'दिन प्रति शहर'), formatCount(climate.dates.length)],
                  [t('Period', 'अवधि'), `${climate.dates[0].slice(0, 4)}–${climate.dates[climate.dates.length - 1].slice(0, 4)}`],
                  [t('Complete years', 'पूर्ण वर्ष'), String(climate.retrieval.period.completeYears)],
                ].map(([label, value]) => (
                  <div key={label} className="inset-field px-2.5 py-2">
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
                    <dd className="mono mt-0.5 text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2.5 text-[0.68rem] leading-relaxed text-ink-soft">
                {t('Provider', 'प्रदाता')}: {climate.source.provider} · {t('Model', 'मॉडल')}: {climate.source.underlyingModel} ({climate.source.model}) · {t('Retrieved', 'प्राप्त')}: {formatDateTimeUtc(climate.retrieval.retrievedAt)} · {climate.source.licence}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  ['tmean', '°C'],
                  ['tmax', '°C'],
                  ['tmin', '°C'],
                  ['precip', 'mm/day'],
                ].map(([field, unit]) => (
                  <span key={field} className="badge bg-surface-2 text-[0.66rem] text-ink-soft">
                    <span className="mono font-semibold text-accent-strong">{field}</span> {unit}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={onClimateSummaryCsv} data-testid="download-climate-summary">
                  <Download size={14} aria-hidden="true" />
                  {t('Annual summary CSV (8 cities)', 'वार्षिक सारांश CSV (8 शहर)')}
                </button>
                <a className="btn btn-ghost btn-sm" href={dataUrl('data/climate-daily.json')} download="astrion-climate-daily.json">
                  <Database size={14} aria-hidden="true" />
                  {t('Raw JSON (1.85 MB)', 'कच्चा JSON (1.85 MB)')}
                </a>
              </div>
              <details className="mt-3 text-xs leading-relaxed text-ink-soft">
                <summary className="cursor-pointer text-[0.74rem] font-semibold text-ink">
                  {t('Cities, grid cells & validation', 'शहर, ग्रिड सेल और सत्यापन')}
                </summary>
                <div className="scroll-area mt-2 max-h-72 overflow-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Cities table (scrollable)', 'शहर तालिका (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci">
                    <thead className="sticky top-0 z-10 bg-surface-2">
                      <tr>
                        <th scope="col">{t('City', 'शहर')}</th>
                        <th scope="col">{t('State', 'राज्य')}</th>
                        <th scope="col">{t('Requested lat, lon', 'अनुरोधित अक्षांश, देशांतर')}</th>
                        <th scope="col">{t('Grid cell lat, lon', 'ग्रिड सेल अक्षांश, देशांतर')}</th>
                        <th scope="col">{t('Elevation (m)', 'ऊँचाई (मी)')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {climate.cities.map((c) => (
                        <tr key={c.id}>
                          <th scope="row" className="text-left font-semibold">{localCityName(c.id, c.name, language)}</th>
                          <td>{c.state}</td>
                          <td className="mono">{c.latitude.toFixed(3)}, {c.longitude.toFixed(3)}</td>
                          <td className="mono">{c.gridLatitude.toFixed(3)}, {c.gridLongitude.toFixed(3)}</td>
                          <td className="mono">{formatNumber(c.elevationM, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2">
                  {t(
                    `Every city has all ${formatCount(climate.dates.length)} calendar days and zero missing temperature or rainfall values in the bundled snapshot. Missing values in live or imported data are still handled as null, never zero.`,
                    `हर शहर में सभी ${formatCount(climate.dates.length)} कैलेंडर दिन हैं और बंडल स्नैपशॉट में तापमान या वर्षा का एक भी मान अनुपलब्ध नहीं है। लाइव या आयातित डेटा में अनुपलब्ध मान फिर भी null रहते हैं, शून्य नहीं।`,
                  )}
                </p>
                <p className="mt-1.5">{climate.source.attribution}</p>
              </details>
            </>
          ) : null}
        </article>

        {/* Exoplanet dataset */}
        <article className="card min-w-0 p-4" aria-labelledby="exo-dataset-heading">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="exo-dataset-heading" className="flex items-center gap-2 text-base font-bold text-ink">
              <Orbit size={18} className="text-accent-2" aria-hidden="true" />
              {t('Exoplanet snapshot · PSCompPars', 'बाह्यग्रह स्नैपशॉट · PSCompPars')}
            </h2>
            <span className="badge bg-surface-2 text-[0.64rem] text-ink-soft">NASA Exoplanet Archive</span>
          </div>
          {exoplanetStatus === 'error' ? (
            <ErrorState message={exoplanetError ?? t('Unknown error', 'अज्ञात त्रुटि')} onRetry={() => void retryExoplanets()} />
          ) : exoplanets && exoSummary ? (
            <>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                {t(
                  'Confirmed planets from the NASA Exoplanet Archive PSCompPars table (TAP). Values keep archive fields; missing mass, radius, period or temperature stay null and show as “—”.',
                  'NASA Exoplanet Archive PSCompPars तालिका (TAP) के पुष्ट ग्रह। मान आर्काइव क्षेत्रों के रूप में रहते हैं; अनुपलब्ध द्रव्यमान, त्रिज्या, काल या तापमान null रहते हैं और “—” दिखते हैं।',
                )}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [t('Planets', 'ग्रह'), formatCount(exoSummary.total)],
                  [t('With radius', 'त्रिज्या उपलब्ध'), formatCount(exoSummary.withRadius)],
                  [t('With eq. temp', 'संतुलन ताप. उपलब्ध'), formatCount(exoSummary.withEqTemp)],
                  [t('Discovery span', 'खोज अवधि'), `${exoSummary.earliestYear ?? '—'}–${exoSummary.latestYear ?? '—'}`],
                ].map(([label, value]) => (
                  <div key={label} className="inset-field px-2.5 py-2">
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
                    <dd className="mono mt-0.5 text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2.5 text-[0.68rem] leading-relaxed text-ink-soft">
                {t('Provider', 'प्रदाता')}: {exoplanets.source.provider} · {t('Table', 'तालिका')}: {exoplanets.source.table} · {t('Retrieved', 'प्राप्त')}: {formatDateTimeUtc(exoplanets.retrieval.retrievedAt)} · {exoplanets.source.licence}
              </p>
              <div className="mt-3 space-y-1.5">
                {exoMethods.slice(0, 5).map((m) => {
                  const pct = (m.count / exoplanets.planets.length) * 100;
                  return (
                    <div key={m.method} className="text-[0.68rem]">
                      <div className="mb-0.5 flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-ink">{m.method}</span>
                        <span className="mono shrink-0 text-ink-soft">{formatCount(m.count)} · {formatNumber(pct, 1)}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-accent-2" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={onExoplanetCsv} data-testid="download-exoplanets-csv">
                  <Download size={14} aria-hidden="true" />
                  {t('Full exoplanet CSV', 'पूरा बाह्यग्रह CSV')}
                </button>
                <a className="btn btn-ghost btn-sm" href={dataUrl('data/exoplanets.json')} download="astrion-exoplanets.json">
                  <Database size={14} aria-hidden="true" />
                  {t('Raw JSON (3.1 MB)', 'कच्चा JSON (3.1 MB)')}
                </a>
              </div>
              <details className="mt-3 text-xs leading-relaxed text-ink-soft">
                <summary className="cursor-pointer text-[0.74rem] font-semibold text-ink">
                  {t('Field completeness & missing values', 'क्षेत्र पूर्णता और अनुपलब्ध मान')}
                </summary>
                <div className="scroll-area mt-2 max-h-72 overflow-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Fields table (scrollable)', 'क्षेत्र तालिका (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci">
                    <thead className="sticky top-0 z-10 bg-surface-2">
                      <tr>
                        <th scope="col">{t('Field', 'क्षेत्र')}</th>
                        <th scope="col">{t('Meaning', 'अर्थ')}</th>
                        <th scope="col">{t('Unit', 'इकाई')}</th>
                        <th scope="col">{t('Reported', 'उपलब्ध')}</th>
                        <th scope="col">{t('Missing', 'अनुपलब्ध')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(exoplanets.fields).map(([field, meta]) => {
                        const missing = exoplanets.retrieval.missingByField[field] ?? 0;
                        return (
                          <tr key={field}>
                            <th scope="row" className="mono text-left text-xs font-semibold">{field}</th>
                            <td>{meta.label}</td>
                            <td className="mono">{meta.unit || '—'}</td>
                            <td className="mono">{formatCount(exoplanets.planets.length - missing)}</td>
                            <td className="mono">{formatCount(missing)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2">
                  {t(
                    'Mass provenance (measured, minimum M sin i, or estimated from a mass–radius relationship) is kept for every planet. Missing values are excluded from any average or filter, and never treated as zero.',
                    'द्रव्यमान स्रोत (मापा, न्यूनतम M sin i, या द्रव्यमान–त्रिज्या संबंध से अनुमानित) हर ग्रह के लिए रखा जाता है। अनुपलब्ध मान किसी औसत या फ़िल्टर में नहीं लिए जाते, और शून्य नहीं माने जाते।',
                  )}
                </p>
                <p className="mt-1.5">{exoplanets.source.attribution}</p>
              </details>
            </>
          ) : null}
        </article>
      </section>

      {/* Interactive data explorer */}
      {climate && exoplanets ? <DataExplorer cities={climate.cities} dates={climate.dates} planets={exoplanets.planets} /> : null}

      {/* Local CSV import */}
      <section className="card mt-4 min-w-0 p-4 sm:p-5" aria-labelledby="import-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="import-heading" className="flex items-center gap-2 text-base font-bold text-ink">
              <FileSpreadsheet size={17} className="text-warn" aria-hidden="true" />
              {t('Inspect your own CSV', 'अपनी CSV देखिए')}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              {t(
                'Parsed locally with Papa Parse — nothing is uploaded or kept after reload. Blank cells count as missing, not zero.',
                'Papa Parse से स्थानीय रूप से पढ़ी जाती है — कुछ अपलोड नहीं होता और रीलोड पर नहीं रहता। खाली सेल अनुपलब्ध गिने जाते हैं, शून्य नहीं।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn btn-primary btn-sm cursor-pointer" htmlFor="csv-file">
              <Upload size={14} aria-hidden="true" />
              {importBusy ? t('Reading…', 'पढ़ा जा रहा है…') : t('Choose CSV file', 'CSV फ़ाइल चुनिए')}
            </label>
            <input
              ref={fileRef}
              id="csv-file"
              type="file"
              accept=".csv,text/csv,text/plain"
              className="sr-only"
              onChange={(event) => {
                onImportFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            {imported ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setImported(null)}>
                <Trash2 size={14} aria-hidden="true" />
                {t('Clear imported preview', 'आयातित झलक हटाएँ')}
              </button>
            ) : (
              <span className="text-[0.68rem] text-ink-soft">{t('Try a CSV exported from Climate Lab.', 'क्लाइमेट लैब से निर्यात CSV आज़माइए।')}</span>
            )}
          </div>
        </div>

        {importError ? (
          <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-medium text-danger" role="alert">
            {importError}
          </p>
        ) : null}

        {imported ? (
          <div className="mt-4 space-y-3" data-testid="import-preview">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{imported.filename}</span>
              <span className="badge bg-success-soft text-[#0c5650]">
                <CheckCircle2 size={12} aria-hidden="true" />
                {formatCount(imported.totalRows)} {t('rows', 'पंक्तियाँ')} · {formatCount(imported.columns.length)} {t('columns', 'स्तंभ')}
              </span>
              {imported.truncated ? (
                <span className="badge bg-warn-soft text-warn-ink">
                  {t(`Preview limited to the first ${MAX_PREVIEW_ROWS} rows`, `झलक पहली ${MAX_PREVIEW_ROWS} पंक्तियों तक सीमित`)}
                </span>
              ) : null}
            </div>

            {imported.errors.length > 0 ? (
              <Callout tone="warn" title={t('Papa Parse reported some issues', 'Papa Parse ने कुछ समस्याएँ बताईं')}>
                <ul className="list-disc space-y-0.5 pl-4">
                  {imported.errors.map((e, i) => (
                    <li key={i}>
                      {e.row > 0 ? `${t('Row', 'पंक्ति')} ${e.row}: ` : ''}
                      {e.message}
                    </li>
                  ))}
                </ul>
              </Callout>
            ) : (
              <p className="text-xs text-ink-soft">{t('No parse errors were reported for the previewed rows.', 'झलक की गई पंक्तियों में कोई पार्स त्रुटि नहीं बताई गई।')}</p>
            )}

            <div className="grid gap-4 xl:grid-cols-2">
              <div className="min-w-0">
                <h3 className="mb-2 text-xs font-semibold text-ink">{t('Column summary (from previewed rows)', 'स्तंभ सारांश (झलक की पंक्तियों से)')}</h3>
                <div className="scroll-area max-h-64 overflow-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Column summary (scrollable)', 'स्तंभ सारांश (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci">
                    <thead className="sticky top-0 z-10 bg-surface-2">
                      <tr>
                        <th scope="col">{t('Column', 'स्तंभ')}</th>
                        <th scope="col">{t('Type', 'प्रकार')}</th>
                        <th scope="col">{t('Missing', 'अनुपलब्ध')}</th>
                        <th scope="col">{t('Numeric', 'संख्यात्मक')}</th>
                        <th scope="col">{t('Min', 'न्यूनतम')}</th>
                        <th scope="col">{t('Max', 'अधिकतम')}</th>
                        <th scope="col">{t('Mean', 'औसत')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importedSummary.map((s) => (
                        <tr key={s.col}>
                          <th scope="row" className="mono text-left text-xs font-semibold">{s.col}</th>
                          <td>
                            {s.kind === 'numeric'
                              ? t('Number', 'संख्या')
                              : s.kind === 'empty'
                                ? t('All blank', 'सभी खाली')
                                : t('Text', 'पाठ')}
                          </td>
                          <td className="mono">{formatCount(s.missing)}</td>
                          <td className="mono">{formatCount(s.numeric)}</td>
                          <td className="mono">{s.min !== null ? formatNumber(s.min, 2) : '—'}</td>
                          <td className="mono">{s.max !== null ? formatNumber(s.max, 2) : '—'}</td>
                          <td className="mono">{s.mean !== null ? formatNumber(s.mean, 2) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {imported.columns.length > 12 ? (
                  <p className="mt-1.5 text-[0.68rem] text-ink-soft">{t(`Summary shows the first 12 of ${imported.columns.length} columns; the preview table shows all of them.`, `सारांश ${imported.columns.length} में से पहले 12 स्तंभ दिखाता है; झलक तालिका सभी दिखाती है।`)}</p>
                ) : null}
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 text-xs font-semibold text-ink">{t('First rows', 'पहली पंक्तियाँ')}</h3>
                <div className="scroll-area max-h-64 overflow-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Imported rows preview (scrollable)', 'आयातित पंक्तियों की झलक (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci">
                    <thead className="sticky top-0 z-10 bg-surface-2">
                      <tr>
                        {imported.columns.map((col) => (
                          <th key={col} scope="col">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {imported.rows.slice(0, 8).map((row, index) => (
                        <tr key={index}>
                          {imported.columns.map((col) => (
                            <td key={col} className="whitespace-nowrap">{row[col] === '' || row[col] === undefined ? <span className="text-ink-soft">—</span> : row[col]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[0.7rem] text-ink-soft">
        <Info size={13} aria-hidden="true" />
        {t('Need definitions? See ', 'परिभाषाएँ चाहिए? देखिए ')}
        <Link to="/sources" className="font-medium text-accent-strong underline underline-offset-2">
          {t('Sources & methods', 'स्रोत और विधियाँ')}
        </Link>
        {' · '}
        <Link to="/learn" className="font-medium text-accent-strong underline underline-offset-2">
          {t('Glossary', 'शब्दावली')}
        </Link>
      </p>
    </div>
  );
}
