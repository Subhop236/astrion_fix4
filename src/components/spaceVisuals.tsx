/**
 * Space visuals for the Space Lab and Compare Studio:
 *  - PlanetVisual: deterministic procedural artistic impression (never a photo).
 *  - PlanetSizeComparison: circles whose diameters are proportional to radius.
 *  - OrbitSimulator: educational circular-orbit animation using real periods.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useUi } from '../app/hooks';
import { usePreferences } from '../app/store';
import { assetUrl } from '../services/data/assets';
import { classNames, formatNumber } from '../utils/format';

/* ------------------------------ PlanetVisual ----------------------------- */

function hashCode(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

function planetPalette(eqTemp: number | null | undefined, name: string): { light: string; mid: string; dark: string } {
  const shift = (hashCode(name) % 18) - 9;
  if (eqTemp === null || eqTemp === undefined || !Number.isFinite(eqTemp)) {
    return { light: `hsl(${208 + shift} 22% 74%)`, mid: `hsl(${212 + shift} 20% 48%)`, dark: `hsl(${216 + shift} 26% 22%)` };
  }
  if (eqTemp < 180) {
    return { light: `hsl(${192 + shift} 55% 82%)`, mid: `hsl(${202 + shift} 52% 58%)`, dark: `hsl(${214 + shift} 48% 28%)` };
  }
  if (eqTemp < 260) {
    return { light: `hsl(${196 + shift} 46% 78%)`, mid: `hsl(${208 + shift} 44% 52%)`, dark: `hsl(${220 + shift} 44% 25%)` };
  }
  if (eqTemp < 360) {
    return { light: `hsl(${164 + shift} 36% 74%)`, mid: `hsl(${174 + shift} 34% 48%)`, dark: `hsl(${188 + shift} 38% 24%)` };
  }
  if (eqTemp < 600) {
    return { light: `hsl(${34 + shift} 60% 76%)`, mid: `hsl(${26 + shift} 58% 52%)`, dark: `hsl(${16 + shift} 54% 28%)` };
  }
  if (eqTemp < 1100) {
    return { light: `hsl(${24 + shift} 72% 70%)`, mid: `hsl(${16 + shift} 68% 48%)`, dark: `hsl(${8 + shift} 62% 25%)` };
  }
  return { light: `hsl(${44 + shift} 82% 76%)`, mid: `hsl(${32 + shift} 78% 52%)`, dark: `hsl(${18 + shift} 70% 26%)` };
}

export function PlanetVisual({
  name,
  radius,
  eqTemp,
  size = 72,
  className,
  earth = false,
}: {
  name: string;
  radius: number | null;
  eqTemp?: number | null;
  size?: number;
  className?: string;
  earth?: boolean;
}) {
  const { t } = useUi();
  const palette = planetPalette(eqTemp, name);
  const bands = (hashCode(name) % 30) - 15;
  const label = earth
    ? t(`${name} reference visual (NASA Blue Marble texture)`, `${name} संदर्भ चित्र (NASA Blue Marble बनावट)`)
    : t(
        `Artistic impression of ${name}, not a photograph${radius !== null ? `; radius ${formatNumber(radius, 2)} Earth radii` : '; radius not reported'}`,
        `${name} का कलात्मक चित्रण, फ़ोटो नहीं${radius !== null ? `; त्रिज्या ${formatNumber(radius, 2)} पृथ्वी त्रिज्या` : '; त्रिज्या अनुपलब्ध'}`,
      );

  return (
    <span
      className={classNames('relative inline-block shrink-0 rounded-full', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      {earth || name === 'Earth' ? (
        <span className="absolute inset-0 overflow-hidden rounded-full bg-[#16324a] shadow-[inset_-8px_-8px_16px_rgba(4,10,20,0.6),0_4px_12px_rgba(10,20,32,0.25)]">
          <span
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${assetUrl('earth/earth-blue-marble.jpg')})`,
              backgroundSize: '200% 100%',
              backgroundPosition: '68% 46%',
            }}
          />
          <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_28%,rgba(255,255,255,0.28),transparent_38%,rgba(4,12,24,0.55)_84%)]" />
        </span>
      ) : (
        <span
          className="absolute inset-0 overflow-hidden rounded-full"
          style={{
            background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0) 24%), radial-gradient(circle at 38% 34%, ${palette.light} 0%, ${palette.mid} 48%, ${palette.dark} 82%, #07101a 100%)`,
            boxShadow: 'inset -7px -7px 14px rgba(3,8,16,0.55), 0 4px 12px rgba(10,20,32,0.22)',
          }}
        >
          <span
            className="absolute inset-0 rounded-full opacity-50"
            style={{
              background: `repeating-linear-gradient(${168 + bands}deg, rgba(255,255,255,0.11) 0 7%, transparent 7% 16%, rgba(0,0,0,0.1) 16% 22%, transparent 22% 31%)`,
            }}
          />
        </span>
      )}
      {radius === null ? (
        <span className="absolute inset-0 rounded-full border border-dashed border-ink-soft/60" aria-hidden="true" />
      ) : null}
    </span>
  );
}

/* -------------------------- PlanetSizeComparison ------------------------- */

export interface SizeComparisonPlanet {
  name: string;
  radius: number | null;
  eqTemp?: number | null;
  isEarth?: boolean;
}

export function PlanetSizeComparison({
  planets,
  className,
  maxDiameter = 128,
}: {
  planets: SizeComparisonPlanet[];
  className?: string;
  maxDiameter?: number;
}) {
  const { t } = useUi();
  const radii = planets.map((p) => p.radius).filter((r): r is number => r !== null && r > 0);
  const maxRadius = radii.length > 0 ? Math.max(...radii) : 1;

  const gridCols =
    planets.length <= 2
      ? 'grid-cols-2'
      : planets.length === 3
        ? 'grid-cols-3'
        : 'grid-cols-2 sm:grid-cols-4';

  const boxHeight = Math.min(84, Math.max(56, maxDiameter + 8));

  return (
    <div className={classNames('flex min-w-0 flex-1 flex-col', className)} data-testid="planet-size-comparison">
      <div
        className={classNames('grid gap-2.5 pb-2 pt-2', gridCols)}
        role="list"
        aria-label={t('Proportional planet size comparison', 'आनुपातिक ग्रह आकार तुलना')}
      >
        {planets.map((planet) => {
          const diameter = planet.radius !== null && planet.radius > 0 ? Math.max(8, (planet.radius / maxRadius) * maxDiameter) : 34;
          return (
            <div
              key={planet.name}
              role="listitem"
              className="flex min-w-0 flex-col items-center justify-between gap-1.5 rounded-xl border border-line/45 bg-surface-2/65 px-2 py-2.5 text-center"
            >
              <div className="flex w-full items-center justify-center" style={{ height: boxHeight }}>
                {planet.radius !== null && planet.radius > 0 ? (
                  <PlanetVisual name={planet.name} radius={planet.radius} eqTemp={planet.eqTemp} size={diameter} earth={planet.isEarth} />
                ) : (
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-ink-soft/50 text-xs text-ink-soft"
                    aria-label={t('Radius not reported', 'त्रिज्या अनुपलब्ध')}
                  >
                    —
                  </span>
                )}
              </div>
              <div className="w-full min-w-0">
                <p className="truncate text-xs font-semibold text-ink" title={planet.name}>
                  {planet.name}
                </p>
                <p className="mono text-[0.68rem] text-ink-soft">
                  {planet.radius !== null ? `${formatNumber(planet.radius, 2)} R⊕` : t('not reported', 'अनुपलब्ध')}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-auto pt-2.5 text-[0.7rem] leading-relaxed text-ink-soft">
        {t(
          'Circle diameters are proportional to each planet’s reported radius in Earth radii (R⊕); a missing radius is shown as a dashed placeholder. Surfaces are artistic impressions, not photographs, and no planet is depicted to scale in spin or appearance.',
          'वृत्तों के व्यास प्रत्येक ग्रह की बताई गई त्रिज्या (पृथ्वी त्रिज्या, R⊕) के समानुपाती हैं; अनुपलब्ध त्रिज्या डैशदार प्लेसहोल्डर से दिखती है। सतहें कलात्मक चित्रण हैं, फ़ोटो नहीं, और किसी ग्रह का घूर्णन या रूप पैमाने पर नहीं दिखाया गया है।',
        )}
      </p>
    </div>
  );
}

/* ------------------------------ OrbitSimulator --------------------------- */

export interface SimulatedPlanet {
  name: string;
  period: number | null;
  radius?: number | null;
  eqTemp?: number | null;
}

const SPEED_MULTIPLIERS = [0.25, 1, 4, 16] as const;
const CX = 260;
const CY = 184;
const OUTER_R = 148;
const INNER_R = 42;

export function OrbitSimulator({
  planets,
  title,
  className,
  testId = 'orbit-simulator',
}: {
  planets: SimulatedPlanet[];
  title?: string;
  className?: string;
  testId?: string;
}) {
  const { t } = useUi();
  const reducePref = usePreferences((s) => s.motion);
  const [systemReduce, setSystemReduce] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const reduceMotion = reducePref === 'reduce' || systemReduce;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystemReduce(query.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  const valid = useMemo(() => {
    return planets
      .filter((p): p is SimulatedPlanet & { period: number } => p.period !== null && Number.isFinite(p.period) && p.period > 0)
      .slice()
      .sort((a, b) => a.period - b.period);
  }, [planets]);

  const omitted = planets.length - valid.length;
  const validKey = valid.map((p) => `${p.name}:${p.period}`).join('|');
  const maxPeriod = valid.length > 0 ? valid[valid.length - 1].period : 1;
  const baseDaysPerSecond = Math.max(0.15, maxPeriod / 70);

  const [playing, setPlaying] = useState(!reduceMotion);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [selectedName, setSelectedName] = useState<string | null>(valid[0]?.name ?? null);
  const [resetToken, setResetToken] = useState(0);
  const domId = `orbit-sim-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    if (reduceMotion) setPlaying(false);
  }, [reduceMotion]);

  useEffect(() => {
    if (!valid.some((p) => p.name === selectedName)) setSelectedName(valid[0]?.name ?? null);
  }, [valid, selectedName]);

  const planetRefs = useRef<(SVGCircleElement | null)[]>([]);
  const elapsedRef = useRef(0);
  const visibleRef = useRef(true);
  const speedMult = SPEED_MULTIPLIERS[speedIndex];
  const speedRef = useRef(speedMult);
  speedRef.current = speedMult;

  const orbitRadii = useMemo(() => {
    if (valid.length <= 1) return valid.length === 1 ? [OUTER_R * 0.72] : [];
    return valid.map((_, i) => INNER_R + (i * (OUTER_R - INNER_R)) / (valid.length - 1));
  }, [valid]);

  const orbitRadiiRef = useRef(orbitRadii);
  orbitRadiiRef.current = orbitRadii;
  const validRef = useRef(valid);
  validRef.current = valid;

  const positionPlanets = useCallback(() => {
    const list = validRef.current;
    const radii = orbitRadiiRef.current;
    const elapsed = elapsedRef.current;
    for (let i = 0; i < list.length; i += 1) {
      const el = planetRefs.current[i];
      if (!el) continue;
      const phase = i * 0.72;
      const angle = phase - (elapsed / list[i].period) * Math.PI * 2;
      const r = radii[i] ?? INNER_R;
      el.setAttribute('cx', (CX + Math.cos(angle) * r).toFixed(2));
      el.setAttribute('cy', (CY + Math.sin(angle) * r).toFixed(2));
    }
  }, []);

  useEffect(() => {
    elapsedRef.current = 0;
    positionPlanets();
  }, [resetToken, validKey, positionPlanets]);

  useEffect(() => {
    const container = document.getElementById(domId);
    const observer =
      typeof IntersectionObserver !== 'undefined' && container
        ? new IntersectionObserver((entries) => {
            visibleRef.current = Boolean(entries[0]?.isIntersecting);
          })
        : null;
    if (container) observer?.observe(container);
    return () => observer?.disconnect();
  }, [domId]);

  useEffect(() => {
    positionPlanets();
    if (!playing || reduceMotion) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (ts: number) => {
      raf = window.requestAnimationFrame(tick);
      if (document.visibilityState === 'hidden' || !visibleRef.current) {
        last = ts;
        return;
      }
      const dt = last === null ? 0 : Math.min(0.1, (ts - last) / 1000);
      last = ts;
      elapsedRef.current += dt * baseDaysPerSecond * speedRef.current;
      positionPlanets();
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, reduceMotion, baseDaysPerSecond, validKey, positionPlanets]);

  const selected = valid.find((p) => p.name === selectedName) ?? null;

  if (valid.length === 0) {
    return (
      <div className={classNames('card p-4 text-sm leading-relaxed text-ink-soft sm:p-5', className)}>
        {title ? <h3 className="mb-2 text-base font-semibold text-ink">{title}</h3> : null}
        {t(
          'None of these planets has a reported orbital period in the snapshot, so an orbit simulation cannot be drawn. A missing period is not treated as zero.',
          'इन ग्रहों में से किसी का परिक्रमा काल स्नैपशॉट में उपलब्ध नहीं है, इसलिए कक्षा अनुकरण नहीं बनाया जा सकता। अनुपलब्ध काल को शून्य नहीं माना जाता।',
        )}
      </div>
    );
  }

  const selectedPeriodLabel = selected ? `${formatNumber(selected.period, selected.period < 100 ? 2 : 1)} ${t('days', 'दिन')}` : '—';

  return (
    <div className={classNames('card flex min-w-0 flex-col overflow-hidden p-4 sm:p-5', className)} id={domId} data-testid={testId}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{title ?? t('Orbital timing simulator', 'कक्षीय समय अनुकरण')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            {t(
              'Educational circular-orbit model. Angular speed comes from each planet’s real orbital period; orbit spacing and planet size are schematic, and positions are not current ephemerides.',
              'शैक्षिक वृत्ताकार-कक्षा मॉडल। कोणीय गति हर ग्रह के वास्तविक परिक्रमा काल से आती है; कक्षाओं का अंतर और ग्रह का आकार योजनाबद्ध हैं, और स्थितियाँ वर्तमान खगोलीय स्थिति नहीं हैं।',
            )}
          </p>
        </div>
      </div>

      <div className="mt-3 grid flex-1 items-center gap-3 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative min-w-0 rounded-2xl bg-[#0c1926] p-2">
          <svg
            viewBox="0 0 520 368"
            className="mx-auto block h-auto w-full max-w-[34rem]"
            role="img"
            aria-label={t(
              `Schematic circular orbits of ${valid.map((p) => p.name).join(', ')}. Outer planets move more slowly in proportion to their orbital periods.`,
              `${valid.map((p) => p.name).join(', ')} की योजनाबद्ध वृत्ताकार कक्षाएँ। बाहरी ग्रह अपने परिक्रमा काल के अनुपात में धीमे चलते हैं।`,
            )}
          >
            <defs>
              <radialGradient id="sim-star" cx="50%" cy="45%" r="60%">
                <stop offset="0%" stopColor="#fff3d4" />
                <stop offset="45%" stopColor="#e8b86a" />
                <stop offset="100%" stopColor="rgba(232,184,106,0)" />
              </radialGradient>
              <radialGradient id="sim-bg" cx="50%" cy="50%" r="70%">
                <stop offset="0%" stopColor="#17324a" />
                <stop offset="100%" stopColor="#0a1622" />
              </radialGradient>
            </defs>
            <rect x="0" y="0" width="520" height="368" rx="16" fill="url(#sim-bg)" />
            {Array.from({ length: 28 }).map((_, i) => (
              <circle
                key={i}
                cx={(i * 137) % 520}
                cy={(i * 83) % 368}
                r={i % 5 === 0 ? 1.1 : 0.6}
                fill="#dbe9f5"
                opacity={0.25 + (i % 4) * 0.12}
              />
            ))}
            <circle cx={CX} cy={CY} r="44" fill="url(#sim-star)" opacity="0.75" />
            <circle cx={CX} cy={CY} r="7.5" fill="#ffe3a8" />
            <circle cx={CX} cy={CY} r="13" fill="none" stroke="#e8b86a" strokeOpacity="0.35" strokeWidth="1" />
            {valid.map((planet, i) => {
              const r = orbitRadii[i] ?? INNER_R;
              const active = planet.name === selectedName;
              return (
                <circle
                  key={`orbit-${planet.name}`}
                  cx={CX}
                  cy={CY}
                  r={r}
                  fill="none"
                  stroke={active ? '#d99a42' : '#8fb4d6'}
                  strokeOpacity={active ? 0.85 : 0.22}
                  strokeWidth={active ? 1.6 : 1}
                  strokeDasharray={active ? undefined : '3 5'}
                />
              );
            })}
            {valid.map((planet, i) => {
              const active = planet.name === selectedName;
              const dot = Math.max(4.5, Math.min(9, 4.5 + (planet.radius ?? 1) * 0.9));
              return (
                <g key={`planet-${planet.name}`}>
                  <circle
                    ref={(el) => {
                      planetRefs.current[i] = el;
                    }}
                    cx={CX}
                    cy={CY}
                    r={dot}
                    fill={active ? '#f0b25b' : '#8fc7ea'}
                    stroke={active ? '#fff7e6' : '#d9ecfb'}
                    strokeWidth={active ? 1.8 : 1}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedName(planet.name)}
                  />
                </g>
              );
            })}
          </svg>
          <p className="mt-1 px-2 pb-1 text-[0.62rem] leading-relaxed text-white/50">
            {t('Not to scale · circular orbits · not current positions', 'पैमाने पर नहीं · वृत्ताकार कक्षाएँ · वर्तमान स्थितियाँ नहीं')}
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? t('Pause orbit simulation', 'कक्षा अनुकरण रोकें') : t('Play orbit simulation', 'कक्षा अनुकरण चलाएँ')}
              data-testid="orbit-play-toggle"
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              {playing ? t('Pause', 'रोकें') : t('Play', 'चलाएँ')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setResetToken((n) => n + 1);
                setPlaying(false);
              }}
              data-testid="orbit-reset"
            >
              <RotateCcw size={13} aria-hidden="true" />
              {t('Reset', 'रीसेट')}
            </button>
          </div>

          <div>
            <p className="label">{t('Speed', 'गति')}</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Simulation speed', 'अनुकरण गति')}>
              {SPEED_MULTIPLIERS.map((mult, i) => (
                <button
                  key={mult}
                  type="button"
                  className="chip !min-h-[1.85rem] !px-2 !text-[0.7rem]"
                  aria-pressed={speedIndex === i}
                  onClick={() => setSpeedIndex(i)}
                >
                  {mult}×
                </button>
              ))}
            </div>
            <p className="mt-1 text-[0.66rem] text-ink-soft">
              {t('1× ≈', '1× ≈')} {formatNumber(baseDaysPerSecond, 1)} {t('simulated days per second', 'अनुकरण दिन प्रति सेकंड')}
            </p>
          </div>

          <div>
            <p className="label">{t('Highlight a planet', 'ग्रह चुनें')}</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Planets in the simulation', 'अनुकरण के ग्रह')}>
              {valid.map((planet) => (
                <button
                  key={planet.name}
                  type="button"
                  className="chip !min-h-[1.85rem] !px-2 !text-[0.7rem]"
                  aria-pressed={planet.name === selectedName}
                  onClick={() => setSelectedName(planet.name)}
                >
                  {planet.name}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {selected ? (
                <>
                  <span className="font-semibold text-ink">{selected.name}</span> · {t('period', 'काल')}{' '}
                  <span className="mono font-semibold text-ink">{selectedPeriodLabel}</span>
                </>
              ) : null}
            </p>
          </div>

          {omitted > 0 ? (
            <p className="rounded-lg border border-warn/25 bg-warn-soft/60 px-2.5 py-2 text-[0.68rem] leading-relaxed text-ink-soft">
              {t(
                `${omitted} planet${omitted === 1 ? '' : 's'} not shown because the period is missing in the snapshot.`,
                `${omitted} ग्रह नहीं दिखाए गए क्योंकि स्नैपशॉट में परिक्रमा काल अनुपलब्ध है।`,
              )}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
