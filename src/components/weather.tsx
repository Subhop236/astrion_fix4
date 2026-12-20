/** Current-weather environment for optional keyless Open-Meteo forecast conditions. */
import {
  Cloud,
  CloudMoon,
  CloudSun,
  Droplets,
  Info,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import type { HourlyForecastPoint, WeatherConditionKey } from '../types';
import { useUi } from '../app/hooks';
import { useCurrentWeather } from '../app/useLiveWeather';
import {
  compassDirection,
  compassDirectionHi,
  describeWeatherCode,
  type WeatherCity,
} from '../services/data/liveWeather';
import { classNames, formatNumber } from '../utils/format';
import { Skeleton } from './ui';

const CONDITION_ICONS: Record<WeatherConditionKey, LucideIcon> = {
  clear: Sun,
  'mainly-clear': CloudSun,
  'partly-cloudy': CloudSun,
  overcast: Cloud,
  fog: Cloud,
  drizzle: Cloud,
  rain: Cloud,
  'freezing-rain': Cloud,
  snow: Cloud,
  showers: Cloud,
  'snow-showers': Cloud,
  thunderstorm: Cloud,
};

export function WeatherIcon({
  code,
  isDay,
  size = 22,
  className,
}: {
  code: number | null | undefined;
  isDay?: boolean | null;
  size?: number;
  className?: string;
}) {
  const condition = describeWeatherCode(code);
  if (!condition) {
    return <Cloud size={size} className={className} aria-hidden="true" />;
  }
  if (condition.key === 'clear' && isDay === false) {
    return <Moon size={size} className={className} aria-hidden="true" />;
  }
  if ((condition.key === 'mainly-clear' || condition.key === 'partly-cloudy') && isDay === false) {
    return <CloudMoon size={size} className={className} aria-hidden="true" />;
  }
  const Icon = CONDITION_ICONS[condition.key];
  return <Icon size={size} className={className} aria-hidden="true" />;
}

/** Extract HH:MM from an Open-Meteo local ISO string such as "2026-12-19T06:15". */
function clockFromLocalIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /T(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[1]}:${match[2]}` : null;
}

function minutesFromLocalIso(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /T(\d{2}):(\d{2})/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function clockFromInstant(iso: string | null | undefined, language: 'en' | 'hi'): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(language === 'hi' ? 'hi-IN' : 'en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

type SceneTone = 'day' | 'night' | 'rain' | 'storm' | 'fog' | 'snow' | 'warm';

function sceneTone(code: number | null | undefined, isDay: boolean | null | undefined, temp: number | null | undefined): SceneTone {
  const condition = describeWeatherCode(code);
  const key = condition?.key;
  if (key === 'thunderstorm') return 'storm';
  if (key === 'snow' || key === 'snow-showers') return 'snow';
  if (key === 'fog') return 'fog';
  if (key && ['drizzle', 'rain', 'showers', 'freezing-rain'].includes(key)) return 'rain';
  if (isDay === false) return 'night';
  if (temp !== null && temp !== undefined && temp >= 34) return 'warm';
  return 'day';
}

const TONE_BACKGROUND: Record<SceneTone, string> = {
  day: 'linear-gradient(145deg, #cfe3f3 0%, #e8f0f6 50%, #dde9f2 100%)',
  night: 'linear-gradient(145deg, #0b1626 0%, #13253e 55%, #1d3554 100%)',
  rain: 'linear-gradient(145deg, #b9cad9 0%, #d9e2ea 52%, #c4d3e0 100%)',
  storm: 'linear-gradient(145deg, #43546a 0%, #6d7f93 55%, #4c5f76 100%)',
  fog: 'linear-gradient(145deg, #d5dbe0 0%, #e9edf0 55%, #d9e0e5 100%)',
  snow: 'linear-gradient(145deg, #dbe7f2 0%, #f1f5f9 55%, #dfeaf3 100%)',
  warm: 'linear-gradient(145deg, #f2dfbe 0%, #f4ede1 52%, #e9dcc6 100%)',
};

/** Original procedural SVG illustration: sky, sun/moon, clouds, rain/snow/fog. */
function WeatherScene({
  code,
  isDay,
  tone,
  compact,
}: {
  code: number | null | undefined;
  isDay: boolean | null | undefined;
  tone: SceneTone;
  compact: boolean;
}) {
  const condition = describeWeatherCode(code);
  const key = condition?.key ?? 'partly-cloudy';
  const isClear = key === 'clear' || key === 'mainly-clear';
  const partly = key === 'partly-cloudy';
  const cloudy = ['overcast', 'fog', 'drizzle', 'rain', 'freezing-rain', 'snow', 'showers', 'snow-showers', 'thunderstorm'].includes(key);
  const wet = ['drizzle', 'rain', 'freezing-rain', 'showers', 'thunderstorm'].includes(key);
  const snowy = key === 'snow' || key === 'snow-showers';
  const foggy = key === 'fog';
  const night = isDay === false || tone === 'night';
  const h = compact ? 96 : 128;

  return (
    <div
      className="weather-stage relative h-full w-full overflow-hidden"
      data-tone={tone}
      style={{ background: TONE_BACKGROUND[tone], minHeight: h }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="wx-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff4d0" />
            <stop offset="55%" stopColor="#f5c25b" />
            <stop offset="100%" stopColor="#edaa4c" stopOpacity="0.2" />
          </radialGradient>
          <linearGradient id="wx-cloud" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={night ? '#8ea6c0' : '#ffffff'} />
            <stop offset="100%" stopColor={night ? '#546b86' : '#c8d7e5'} />
          </linearGradient>
          <linearGradient id="wx-cloud-dark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8c9aab" />
            <stop offset="100%" stopColor="#5b6c80" />
          </linearGradient>
        </defs>
        {night ? (
          <>
            <circle cx="150" cy="28" r="15" fill="#e8eef8" opacity="0.94" />
            <circle cx="144" cy="24" r="15" fill={tone === 'night' ? '#0f1e32' : '#5a6d84'} opacity="0.92" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <circle key={i} cx={18 + i * 30} cy={16 + ((i * 17) % 22)} r={i % 2 ? 0.9 : 1.2} fill="#dbe9f8" opacity="0.75" />
            ))}
          </>
        ) : (
          <>
            <circle cx="152" cy="30" r="26" fill="url(#wx-sun)" opacity={tone === 'warm' ? 0.85 : 0.6} />
            <circle cx="152" cy="30" r="13" fill={tone === 'warm' ? '#f3b24a' : '#f3cd7c'} />
          </>
        )}
        {foggy ? (
          <>
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={-10 + i * 8} y={50 + i * 14} width={220 - i * 14} height="5" rx="2.5" fill="#ffffff" opacity={0.55 - i * 0.07} />
            ))}
          </>
        ) : null}
        {cloudy ? (
          <g opacity={tone === 'storm' ? 0.95 : 0.92}>
            <ellipse cx="72" cy="58" rx="34" ry="17" fill="url(#wx-cloud)" />
            <ellipse cx="104" cy="50" rx="28" ry="20" fill="url(#wx-cloud)" />
            <ellipse cx="128" cy="62" rx="30" ry="15" fill="url(#wx-cloud)" />
            <rect x="44" y="60" width="98" height="16" rx="8" fill={tone === 'storm' ? '#6c7d92' : night ? '#5f7691' : '#d3e0ec'} />
            {tone === 'storm' || key === 'overcast' ? (
              <ellipse cx="92" cy="46" rx="34" ry="13" fill="url(#wx-cloud-dark)" opacity="0.55" />
            ) : null}
          </g>
        ) : partly ? (
          <g>
            <ellipse cx="78" cy="62" rx="32" ry="16" fill="url(#wx-cloud)" />
            <ellipse cx="108" cy="54" rx="24" ry="17" fill="url(#wx-cloud)" />
            <rect x="52" y="63" width="80" height="14" rx="7" fill={night ? '#5f7691' : '#d3e0ec'} />
          </g>
        ) : null}
        {!isClear && !cloudy && !partly ? (
          <g>
            <ellipse cx="86" cy="58" rx="34" ry="17" fill="url(#wx-cloud)" />
            <ellipse cx="116" cy="52" rx="25" ry="18" fill="url(#wx-cloud)" />
          </g>
        ) : null}
        {wet ? (
          <g stroke={key === 'thunderstorm' ? '#f6d37b' : '#5e8db9'} strokeWidth="1.7" strokeLinecap="round" opacity="0.8">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <line key={i} x1={58 + i * 13} y1={82 + (i % 2) * 5} x2={54 + i * 13} y2={96 + (i % 2) * 5} />
            ))}
          </g>
        ) : null}
        {snowy ? (
          <g fill="#ffffff" opacity="0.9">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <circle key={i} cx={60 + i * 15} cy={84 + (i % 3) * 9} r="2.4" />
            ))}
          </g>
        ) : null}
        {key === 'thunderstorm' ? (
          <path d="M102 76 l-10 18 h9 l-6 16 l18 -24 h-9 l7 -10 z" fill="#f7d06b" />
        ) : null}
        {foggy ? null : (
          <path d="M0 106 C40 96 70 108 104 102 C142 96 170 104 200 98 V120 H0 Z" fill={night ? '#0a1524' : tone === 'rain' || tone === 'storm' ? '#8ea3b7' : '#b9cddd'} opacity="0.55" />
        )}
      </svg>
      <span className="sr-only">
        {condition ? (night ? `${condition.en}, night` : `${condition.en}`) : 'Weather illustration'}
      </span>
    </div>
  );
}

function WindCompass({ degrees, label, compact }: { degrees: number | null; label: string | null; compact: boolean }) {
  const { t } = useTranslationFallback();
  const size = compact ? 74 : 88;
  const angle = degrees ?? 0;
  return (
    <figure className="flex flex-col items-center gap-1" data-testid="weather-wind-compass">
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${t('Wind direction', 'हवा की दिशा')}: ${label ?? '—'} ${degrees !== null ? `${Math.round(degrees)}°` : ''}`}>
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.5" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" strokeDasharray="2 4" />
        {[
          { l: 'N', x: 50, y: 11 },
          { l: 'E', x: 91, y: 53 },
          { l: 'S', x: 50, y: 95 },
          { l: 'W', x: 9, y: 53 },
        ].map((p) => (
          <text key={p.l} x={p.x} y={p.y} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor" opacity={p.l === 'N' ? 0.9 : 0.5}>
            {p.l}
          </text>
        ))}
        <g transform={`rotate(${angle} 50 50)`}>
          <path d="M50 20 L56 50 L50 44 L44 50 Z" fill="#234a8c" />
          <path d="M50 80 L56 50 L50 56 L44 50 Z" fill="currentColor" opacity="0.28" />
          <circle cx="50" cy="50" r="3.4" fill="currentColor" opacity="0.75" />
        </g>
      </svg>
      <figcaption className="text-center text-[0.66rem] leading-tight text-ink-soft">
        <span className="mono font-semibold text-ink">{degrees !== null ? `${Math.round(degrees)}°` : '—'}</span>
        {label ? <span> · {label}</span> : null}
      </figcaption>
    </figure>
  );
}

/** Tiny local hook so the illustration components can use the shared UI helper. */
function useTranslationFallback() {
  return useUi();
}

function HumidityGauge({ value, compact }: { value: number | null; compact: boolean }) {
  const { t } = useUi();
  const pct = value !== null ? Math.max(0, Math.min(100, value)) : 0;
  const r = 34;
  const c = Math.PI * r;
  return (
    <figure className="flex flex-col items-center gap-1" data-testid="weather-humidity-gauge">
      <svg width={compact ? 88 : 102} height={compact ? 58 : 64} viewBox="0 0 100 62" role="img" aria-label={`${t('Humidity', 'आर्द्रता')}: ${value !== null ? `${Math.round(value)}%` : '—'}`}>
        <path d={`M 14 54 A ${r} ${r} 0 0 1 86 54`} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="8" strokeLinecap="round" />
        <path
          d={`M 14 54 A ${r} ${r} 0 0 1 86 54`}
          fill="none"
          stroke="#5b84c4"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
        />
        <text x="50" y="50" textAnchor="middle" fontSize="17" fontWeight="650" fill="currentColor" fontFamily="IBM Plex Mono, monospace">
          {value !== null ? `${Math.round(value)}%` : '—'}
        </text>
      </svg>
      <figcaption className="text-[0.66rem] text-ink-soft">{t('Humidity', 'आर्द्रता')}</figcaption>
    </figure>
  );
}

function SunArc({
  sunrise,
  sunset,
  observedAt,
  isDay,
  compact,
}: {
  sunrise: string | null;
  sunset: string | null;
  observedAt: string | null;
  isDay: boolean | null;
  compact: boolean;
}) {
  const { t } = useUi();
  const riseMin = minutesFromLocalIso(sunrise);
  const setMin = minutesFromLocalIso(sunset);
  const nowMin = minutesFromLocalIso(observedAt);
  let frac = 0.5;
  if (riseMin !== null && setMin !== null && nowMin !== null && setMin > riseMin) {
    frac = Math.max(0, Math.min(1, (nowMin - riseMin) / (setMin - riseMin)));
  }
  const showMoving = isDay !== false && riseMin !== null && setMin !== null;
  const angle = Math.PI - frac * Math.PI;
  const cx = 100 + 76 * Math.cos(angle);
  const cy = 82 - 70 * Math.sin(angle);
  return (
    <figure className="flex flex-col items-center gap-1" data-testid="weather-sun-arc">
      <svg viewBox="0 0 200 94" className={classNames('h-auto w-full', compact ? 'max-w-[200px]' : 'max-w-[240px]')} role="img" aria-label={t('Sunrise to sunset arc', 'सूर्योदय से सूर्यास्त चाप')}>
        <path d="M12 82 H188" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
        <path d="M24 82 A76 70 0 0 1 176 82" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="3 4" />
        <path d="M24 82 A76 70 0 0 1 176 82" fill="none" stroke="#edaa4c" strokeOpacity="0.55" strokeWidth="1.8" strokeDasharray={`${frac * 174} 200`} />
        {showMoving ? (
          <>
            <circle cx={cx} cy={cy} r="8" fill="#edaa4c" opacity="0.25" />
            <circle cx={cx} cy={cy} r="5" fill="#edaa4c" />
          </>
        ) : (
          <circle cx="150" cy="26" r="5" fill="#9fb6cc" />
        )}
        <text x="10" y="91" fontSize="8.5" fill="currentColor" opacity="0.65" fontFamily="IBM Plex Mono, monospace">
          {clockFromLocalIso(sunrise) ?? '—'}
        </text>
        <text x="190" y="91" textAnchor="end" fontSize="8.5" fill="currentColor" opacity="0.65" fontFamily="IBM Plex Mono, monospace">
          {clockFromLocalIso(sunset) ?? '—'}
        </text>
      </svg>
      <figcaption className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[0.66rem] text-ink-soft">
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Sun size={11} aria-hidden="true" /> {t('Sunrise', 'सूर्योदय')} <span className="mono text-ink">{clockFromLocalIso(sunrise) ?? '—'}</span>
        </span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Moon size={11} aria-hidden="true" /> {t('Sunset', 'सूर्यास्त')} <span className="mono text-ink">{clockFromLocalIso(sunset) ?? '—'}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export function hourlyAfter(points: readonly HourlyForecastPoint[] | undefined, observedAt: string | null | undefined, count = 12): HourlyForecastPoint[] {
  if (!points || points.length === 0) return [];
  const key = observedAt ? observedAt.slice(0, 13) : null;
  const startIndex = key ? points.findIndex((p) => p.time.slice(0, 13) >= key) : 0;
  const start = startIndex === -1 ? 0 : startIndex;
  return points.slice(start, start + count);
}

function HourlyStrip({ points, observedAt, compact }: { points: HourlyForecastPoint[]; observedAt: string | null; compact: boolean }) {
  const { t, language } = useUi();
  const visible = hourlyAfter(points, observedAt, compact ? 8 : 12);
  if (visible.length === 0) return null;
  const temps = visible.map((p) => p.temperatureC).filter((v): v is number => v !== null);
  if (temps.length === 0) return null;
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(0.8, maxT - minT);
  const width = 320;
  const height = compact ? 66 : 84;
  const top = 12;
  const plotBottom = height - 22;
  const x = (i: number) => 14 + i * ((width - 28) / Math.max(1, visible.length - 1));
  const y = (v: number) => top + (1 - (v - minT) / span) * (plotBottom - top - 8);
  const coords = visible
    .map((p, i) => (p.temperatureC === null ? null : { x: x(i), y: y(p.temperatureC), p, i }))
    .filter((v): v is { x: number; y: number; p: HourlyForecastPoint; i: number } => v !== null);
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = coords.length > 1 ? `M ${coords[0].x} ${plotBottom} L ${line.replace(/ /g, ' L ')} L ${coords[coords.length - 1].x} ${plotBottom} Z` : '';

  return (
    <div className="min-w-0" data-testid="weather-hourly">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="sci-label !text-[0.62rem]">{t('Next hours · hourly forecast', 'आगामी घंटे · प्रति घंटा पूर्वानुमान')}</p>
        <p className="hidden text-[0.62rem] text-ink-soft sm:block">
          {t('line = temperature · bars = rain chance', 'रेखा = तापमान · दंड = वर्षा संभावना')}
        </p>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible" role="img" aria-label={t('Hourly temperature and rain probability forecast', 'प्रति घंटा तापमान और वर्षा संभावना पूर्वानुमान')}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="14" x2={width - 14} y1={top + f * (plotBottom - top - 8)} y2={top + f * (plotBottom - top - 8)} stroke="currentColor" strokeOpacity="0.09" strokeDasharray="2 4" />
        ))}
        {area ? <path d={area} fill="#234a8c" opacity="0.1" /> : null}
        {visible.map((p, i) => {
          const prob = p.precipitationProbabilityPct;
          if (prob === null || prob <= 0) return null;
          const bh = Math.max(2, (Math.min(100, prob) / 100) * 14);
          return <rect key={`rain-${p.time}`} x={x(i) - 3} y={plotBottom - bh} width="6" height={bh} rx="1.5" fill="#5b84c4" opacity="0.45" />;
        })}
        <polyline points={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((c) => (
          <g key={c.p.time}>
            <circle cx={c.x} cy={c.y} r="2.6" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="1.6" />
            {c.i % (compact ? 4 : 3) === 0 ? (
              <text x={c.x} y={c.y - 7} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="var(--color-ink)" fontFamily="IBM Plex Mono, monospace">
                {formatNumber(c.p.temperatureC, 0)}°
              </text>
            ) : null}
          </g>
        ))}
        {visible.map((p, i) => {
          if (i % (compact ? 4 : 3) !== 0 && i !== visible.length - 1) return null;
          return (
            <text key={`label-${p.time}`} x={x(i)} y={height - 5} textAnchor="middle" fontSize="8.5" fill="var(--color-ink-soft)" fontFamily="IBM Plex Mono, monospace">
              {clockFromLocalIso(p.time)?.slice(0, 2)}
              {language === 'hi' ? 'ब' : 'h'}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export function WeatherPanel({
  city,
  enabled = true,
  compact = false,
  className,
  showNote = true,
  testIdPrefix = 'weather',
}: {
  city: WeatherCity | null;
  enabled?: boolean;
  compact?: boolean;
  className?: string;
  showNote?: boolean;
  testIdPrefix?: string;
}) {
  const { t, language } = useUi();
  const { status, data, error, stale, refresh } = useCurrentWeather(city, { enabled: enabled && Boolean(city) });

  if (!city) {
    return (
      <div className={classNames('card p-4 text-sm text-ink-soft', className)}>
        {t('Select a city to see current conditions.', 'वर्तमान स्थिति देखने के लिए शहर चुनिए।')}
      </div>
    );
  }

  const condition = data ? describeWeatherCode(data.weatherCode) : null;
  const conditionLabel = condition
    ? language === 'hi'
      ? condition.hi
      : condition.en
    : t('Condition not reported', 'स्थिति उपलब्ध नहीं');
  const windPoint = data ? compassDirection(data.windDirectionDeg) : null;
  const windPointLabel = windPoint ? (language === 'hi' ? compassDirectionHi(windPoint) : windPoint) : null;
  const observed = clockFromLocalIso(data?.observedAt);
  const updated = clockFromInstant(data?.fetchedAt, language);
  const offline = error?.code === 'offline';
  const tone = data ? sceneTone(data.weatherCode, data.isDay, data.temperatureC) : 'day';

  const statusLabel =
    status === 'loading'
      ? t('Refreshing…', 'ताज़ा हो रहा है…')
      : stale
        ? t('Stale · last good reading', 'पुराना · अंतिम सफल रीडिंग')
        : status === 'error'
          ? t('Unavailable', 'अनुपलब्ध')
          : t('Live lookup · cached 10 min', 'लाइव जाँच · 10 मिनट कैश');

  return (
    <section
      className={classNames('card relative overflow-hidden p-4 sm:p-5', className)}
      aria-label={t('Current weather', 'वर्तमान मौसम')}
      data-testid={`${testIdPrefix}-panel`}
      data-status={status}
      data-stale={stale ? 'true' : 'false'}
    >
      <div className="relative flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.08em] text-accent-2">
            <MapPin size={12} aria-hidden="true" />
            {t('Current weather · forecast model', 'वर्तमान मौसम · पूर्वानुमान मॉडल')}
          </p>
          <h2 className={classNames('mt-0.5 font-bold tracking-tight text-ink', compact ? 'text-base' : 'text-lg')}>
            {city.name}
            {city.state ? <span className="ml-1.5 text-xs font-medium text-ink-soft">{city.state}</span> : null}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={classNames(
              'badge hidden sm:inline-flex',
              stale || error ? 'bg-warn-soft text-warn-ink' : status === 'ready' ? 'bg-success-soft text-success-ink' : 'bg-canvas text-ink-soft',
            )}
            role="status"
            data-testid={`${testIdPrefix}-status`}
          >
            {status === 'loading' ? <RefreshCw size={11} className="spin" aria-hidden="true" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
            {statusLabel}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm shrink-0"
            onClick={refresh}
            disabled={status === 'loading'}
            aria-label={t('Refresh current weather', 'वर्तमान मौसम ताज़ा करें')}
            data-testid={`${testIdPrefix}-refresh`}
          >
            <RefreshCw size={13} aria-hidden="true" className={status === 'loading' ? 'spin' : undefined} />
            {t('Refresh', 'ताज़ा करें')}
          </button>
        </div>
      </div>

      {status === 'loading' && !data ? (
        <div className={classNames('mt-4 grid gap-3', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')} aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          {compact ? null : (
            <>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </>
          )}
          <span className="sr-only" role="status">
            {t('Loading current weather…', 'वर्तमान मौसम लोड हो रहा है…')}
          </span>
        </div>
      ) : null}

      {status === 'error' && !data ? (
        <div className="mt-4 rounded-xl border border-warn/30 bg-warn-soft/70 px-3.5 py-3 text-sm" role="status" data-testid={`${testIdPrefix}-error`}>
          <div className="flex items-start gap-2.5">
            {offline ? <WifiOff size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" /> : <Info size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />}
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {offline
                  ? t('Current weather is unavailable offline.', 'ऑफ़लाइन होने पर वर्तमान मौसम उपलब्ध नहीं है।')
                  : t('Current weather could not be loaded.', 'वर्तमान मौसम लोड नहीं हो सका।')}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                {offline
                  ? t(
                      'The bundled 1991–2025 climate snapshot and all investigations still work normally.',
                      'बंडल 1991–2025 जलवायु स्नैपशॉट और सभी जाँचें सामान्य रूप से काम करती रहती हैं।',
                    )
                  : t(
                      'This is an optional live lookup. The bundled climate snapshot and all calculations are unaffected.',
                      'यह एक वैकल्पिक लाइव जाँच है। बंडल जलवायु स्नैपशॉट और सभी गणनाएँ अप्रभावित रहती हैं।',
                    )}
              </p>
              {error && !offline ? <p className="mono mt-1 break-words text-[0.68rem] text-ink-soft">{error.message}</p> : null}
            </div>
          </div>
        </div>
      ) : null}

      {data ? (
        <>
          {(() => {
            const lightText = tone === 'night' || tone === 'storm';
            return (
              <>
                {/* Visual conditions scene with live readings overlaid */}
                <div className={classNames('relative mt-3 min-w-0 overflow-hidden rounded-2xl', compact ? 'min-h-[6.9rem]' : 'min-h-[8.4rem]')}>
                  <div className="absolute inset-0">
                    <WeatherScene code={data.weatherCode} isDay={data.isDay} tone={tone} compact={compact} />
                  </div>
                  <div className={classNames('relative flex h-full flex-col justify-between gap-2.5', compact ? 'p-3' : 'p-4')}>
                    <div className="flex items-start gap-2.5">
                      <span
                        className={classNames(
                          'flex shrink-0 items-center justify-center rounded-xl backdrop-blur-sm',
                          lightText ? 'bg-white/12 text-white' : 'bg-white/60 text-[#2a4c72]',
                        )}
                        style={{ width: compact ? 40 : 44, height: compact ? 40 : 44 }}
                      >
                        <WeatherIcon code={data.weatherCode} isDay={data.isDay} size={compact ? 24 : 27} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={classNames('mono font-semibold leading-none tracking-tight', compact ? 'text-[1.65rem]' : 'text-[1.9rem]', lightText ? 'text-white' : 'text-ink')}
                          data-testid={`${testIdPrefix}-temp`}
                        >
                          {formatNumber(data.temperatureC, 1)}
                          <span className="ml-0.5 text-base font-medium opacity-70">°C</span>
                        </p>
                        <p className={classNames('mt-1 text-sm font-semibold leading-snug', lightText ? 'text-white/90' : 'text-ink')}>{conditionLabel}</p>
                      </div>
                    </div>
                    <div className={classNames('flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.72rem] leading-snug', lightText ? 'text-white/80' : 'text-ink-soft')}>
                      {data.apparentC !== null ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <Thermometer size={12} aria-hidden="true" />
                          {t('Feels like', 'महसूस')} <span className="mono font-semibold">{formatNumber(data.apparentC, 1)} °C</span>
                        </span>
                      ) : null}
                      {data.isDay !== null ? <span className="whitespace-nowrap">{data.isDay ? t('Daytime', 'दिन') : t('Night', 'रात')}</span> : null}
                      {data.precipitationMm !== null ? (
                        <span className="mono whitespace-nowrap">
                          {t('Rain now', 'अभी वर्षा')} {formatNumber(data.precipitationMm, 1)} mm
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Instrument cluster */}
                {!compact ? (
                  <div className="mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-2xl bg-surface-2/70 p-2 text-ink shadow-[var(--shadow-neu-inset)]">
                    <div className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-surface/70 p-2">
                      <WindCompass degrees={data.windDirectionDeg} label={windPointLabel} compact />
                      <p className="mono text-sm font-semibold leading-tight">
                        {data.windSpeedKmh !== null ? `${formatNumber(data.windSpeedKmh, 1)} km/h` : '—'}
                      </p>
                    </div>
                    <div className="flex min-w-0 items-center justify-center rounded-xl bg-surface/70 p-2">
                      <HumidityGauge value={data.humidityPct} compact />
                    </div>
                    <div className="col-span-2 flex min-w-0 items-center justify-center rounded-xl bg-surface/70 p-2">
                      <SunArc sunrise={data.sunrise} sunset={data.sunset} observedAt={data.observedAt} isDay={data.isDay} compact />
                    </div>
                  </div>
                ) : null}
              </>
            );
          })()}

          {!compact && data.hourly && data.hourly.length > 0 ? (
            <div className="mt-3 rounded-2xl bg-surface-2/60 px-3 pb-2 pt-3 text-ink shadow-[var(--shadow-neu-inset)]">
              <HourlyStrip points={data.hourly} observedAt={data.observedAt} compact={false} />
            </div>
          ) : null}

          {compact && data.hourly && data.hourly.length > 0 ? (
            <div className="mt-3 rounded-xl bg-surface-2/60 px-3 pb-1.5 pt-2.5 text-ink shadow-[var(--shadow-neu-inset)]">
              <HourlyStrip points={data.hourly} observedAt={data.observedAt} compact />
            </div>
          ) : null}

          <dl className="relative mt-3 grid grid-cols-2 gap-2">
            {[
              { icon: Droplets, label: t('Humidity', 'आर्द्रता'), value: data.humidityPct !== null ? `${formatNumber(data.humidityPct, 0)}%` : '—' },
              {
                icon: Wind,
                label: t('Wind', 'हवा'),
                value: data.windSpeedKmh !== null ? `${formatNumber(data.windSpeedKmh, 1)} km/h${windPointLabel ? ` · ${windPointLabel}` : ''}` : '—',
              },
              { icon: Cloud, label: t('Precipitation', 'वर्षा'), value: data.precipitationMm !== null ? `${formatNumber(data.precipitationMm, 1)} mm` : '—' },
              {
                icon: Info,
                label: t('Model time (city time)', 'मॉडल समय (शहर समय)'),
                value: observed ?? '—',
                hint: updated ? `${t('Retrieved', 'प्राप्त')} ${updated}` : undefined,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="inset-field min-w-0 px-2.5 py-2">
                  <dt className="flex items-start gap-1 text-[0.62rem] font-semibold uppercase leading-tight tracking-wide text-ink-soft">
                    <Icon size={11} aria-hidden="true" className="mt-px shrink-0" />
                    <span className="min-w-0">{item.label}</span>
                  </dt>
                  <dd className="mono mt-0.5 break-words text-[0.82rem] font-semibold leading-snug text-ink" title={item.value}>
                    {item.value}
                  </dd>
                  {item.hint ? <dd className="mt-0.5 truncate text-[0.62rem] text-ink-soft">{item.hint}</dd> : null}
                </div>
              );
            })}
          </dl>

          {stale && error ? (
            <p className="mt-2 text-xs text-warn" role="status" data-testid={`${testIdPrefix}-stale`}>
              {t('The latest refresh failed. Showing the last successful reading from ', 'नवीनतम रीफ़्रेश विफल। अंतिम सफल रीडिंग दिखाई गई है: ')}
              <span className="mono">{updated ?? '—'}</span>.
            </p>
          ) : null}

          {showNote ? (
            <p className="mt-3 text-[0.68rem] leading-relaxed text-ink-soft">
              {t(
                'Model output for the grid cell near this city, retrieved on demand from Open-Meteo. It describes current conditions and is never used as evidence of climate change.',
                'इस शहर के पास ग्रिड सेल का मॉडल आउटपुट, Open-Meteo से माँग पर प्राप्त। यह वर्तमान स्थिति बताता है और जलवायु परिवर्तन के साक्ष्य के रूप में कभी उपयोग नहीं होता।',
              )}
            </p>
          ) : null}
          {data.modelLatitude !== null && data.modelLongitude !== null ? (
            <p className="mono mt-1 text-[0.62rem] text-ink-soft">
              {t('Model cell', 'मॉडल सेल')}: {formatNumber(data.modelLatitude, 2)}°, {formatNumber(data.modelLongitude, 2)}°
              {data.elevationM !== null ? ` · ${formatNumber(data.elevationM, 0)} m` : ''}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
