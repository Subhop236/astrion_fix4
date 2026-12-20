/**
 * Accessible Recharts chart components used by the Evidence Engine, Climate Lab,
 * Space Lab and Compare Studio. Every chart is paired with a text summary so the
 * information is never available only through colour or hover.
 */
import { useRef, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, ImageDown } from 'lucide-react';
import type { EvidenceChartSpec } from '../types';
import type { AnnualClimateRecord, MonthlyClimateRecord, SeasonalClimateRecord } from '../types/climate';
import { useUi } from '../app/hooks';
import { exportChartPng, downloadText } from '../utils/download';
import { formatNumber, formatSigned, slugify } from '../utils/format';

export const CHART_COLORS = {
  accent: 'var(--color-accent)',
  accent2: 'var(--color-accent-2)',
  warn: 'var(--color-warn)',
  danger: 'var(--color-danger)',
  ink: 'var(--color-ink)',
  soft: 'var(--color-ink-soft)',
  line: 'var(--color-line)',
  grid: 'color-mix(in srgb, var(--color-line) 72%, transparent)',
  surface: 'var(--color-surface)',
};

const axisProps = {
  tick: { fill: CHART_COLORS.soft, fontSize: 11, fontFamily: '"IBM Plex Mono", monospace' },
  stroke: CHART_COLORS.line,
  tickLine: false,
} as const;

/* ------------------------------ Chart frame ------------------------------ */

export function ChartFrame({
  title,
  subtitle,
  summary,
  filename,
  children,
  footer,
  actions,
}: {
  title: string;
  subtitle?: string;
  /** Plain-language description of what the chart shows — read by screen readers and shown as caption. */
  summary: string;
  filename: string;
  children: ReactNode;
  footer?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useUi();
  const chartRef = useRef<HTMLDivElement>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const onExport = async () => {
    if (!chartRef.current) return;
    setExportNote(null);
    const ok = await exportChartPng(chartRef.current, `${slugify(filename) || 'astrion-chart'}.png`, title);
    if (!ok) setExportNote(t('PNG export is not available in this browser.', 'इस ब्राउज़र में PNG निर्यात उपलब्ध नहीं है।'));
  };

  return (
    <figure className="card min-w-0 p-4 sm:p-5">
      <figcaption className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-[0.98rem] font-semibold leading-snug">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-ink-soft">{subtitle}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 no-print">
          {actions}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onExport}
            title={t('Download chart as PNG image', 'चार्ट को PNG छवि के रूप में डाउनलोड करें')}
          >
            <ImageDown size={14} aria-hidden="true" />
            {t('PNG', 'PNG')}
          </button>
        </div>
      </figcaption>
      <div ref={chartRef} className="h-[280px] w-full min-w-0 sm:h-[320px]" role="img" aria-label={`${title}. ${summary}`}>
        {children}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">{summary}</p>
      {footer ? <div className="mt-3">{footer}</div> : null}
      {exportNote ? (
        <p className="mt-2 text-xs text-warn" role="status">
          {exportNote}
        </p>
      ) : null}
    </figure>
  );
}

/* ------------------------------ Tooltips --------------------------------- */

interface TooltipPayloadItem {
  name?: string | number;
  value?: number | string | null;
  color?: string;
  dataKey?: string | number;
}

function TooltipBox({
  active,
  payload,
  label,
  unit = '',
  signed = false,
  digits = 1,
}: {
  active?: boolean;
  payload?: readonly TooltipPayloadItem[];
  label?: string | number;
  unit?: string;
  signed?: boolean;
  digits?: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined && typeof p.value === 'number');
  if (rows.length === 0) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mono mb-1 font-semibold text-ink">{label}</p>
      {rows.map((row, index) => (
        <p key={`${String(row.dataKey ?? row.name ?? index)}`} className="flex items-center gap-2 text-ink-soft">
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ background: row.color ?? CHART_COLORS.accent }} />
          <span className="max-w-[13rem] truncate">{row.name}</span>
          <span className="mono ml-auto font-semibold text-ink">
            {signed ? formatSigned(row.value as number, digits) : formatNumber(row.value as number, digits)}
            {unit ? ` ${unit}` : ''}
          </span>
        </p>
      ))}
    </div>
  );
}

const tooltipStyle = { background: 'transparent', border: 'none', boxShadow: 'none', padding: 0 } as const;

/* ----------------------- Evidence chart: temperature --------------------- */

function TemperatureTrendChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'temperature-trend' }> }) {
  const { t, language } = useUi();
  const data = spec.years.map((year, i) => {
    const fitted = spec.trend ? spec.trend.intercept + spec.trend.slopePerYear * year : null;
    return {
      year: String(year),
      annual: spec.annual[i],
      ma: spec.movingAverage[i],
      fitted,
    };
  });
  const labels = {
    annual: language === 'hi' ? 'वार्षिक औसत' : 'Annual mean',
    ma: language === 'hi' ? '5-वर्षीय चल औसत' : '5-year moving average',
    fitted: language === 'hi' ? 'OLS प्रवृत्ति रेखा' : 'OLS trend line',
  };
  const summary = t(
    `Annual mean temperature (${spec.unit}) for ${spec.cityName}, ${spec.years[0]}–${spec.years[spec.years.length - 1]}. Dots are yearly means, the teal curve is the 5-year moving average and the blue line is the fitted OLS trend.${spec.baseline !== null ? ` Dashed line: ${spec.baselineLabel.toLowerCase()} = ${formatNumber(spec.baseline, 1)} ${spec.unit}.` : ''}`,
    `${spec.cityName} का वार्षिक औसत तापमान (${spec.unit}), ${spec.years[0]}–${spec.years[spec.years.length - 1]}। बिंदु वार्षिक औसत हैं, हरी रेखा 5-वर्षीय चल औसत है और नीली रेखा OLS प्रवृत्ति है।${spec.baseline !== null ? ` बिंदुदार रेखा: ${spec.baselineLabel} = ${formatNumber(spec.baseline, 1)} ${spec.unit}।` : ''}`,
  );
  return (
    <ChartFrame title={t(`Annual mean temperature — ${spec.cityName}`, `वार्षिक औसत तापमान — ${spec.cityName}`)} subtitle={t('Yearly values, 5-year moving average and fitted linear trend', 'वार्षिक मान, 5-वर्षीय चल औसत और निकाली गई रेखीय प्रवृत्ति')} summary={summary} filename={`temperature-trend-${spec.cityName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} domain={['auto', 'auto']} tickFormatter={(v: number) => `${formatNumber(v, 1)}°`} width={52} />
          <Tooltip content={<TooltipBox unit={spec.unit} digits={2} />} wrapperStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          {spec.baseline !== null ? (
            <ReferenceLine y={spec.baseline} stroke={CHART_COLORS.soft} strokeDasharray="5 4" strokeWidth={1.4} label={{ value: spec.baselineLabel, position: 'insideTopRight', fill: CHART_COLORS.soft, fontSize: 11 }} />
          ) : null}
          <Line type="monotone" dataKey="fitted" name={labels.fitted} stroke={CHART_COLORS.accent2} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} connectNulls />
          <Line type="monotone" dataKey="annual" name={labels.annual} stroke={CHART_COLORS.ink} strokeWidth={1.4} strokeOpacity={0.55} dot={{ r: 2.2, fill: CHART_COLORS.ink, strokeWidth: 0 }} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
          <Line type="monotone" dataKey="ma" name={labels.ma} stroke={CHART_COLORS.accent} strokeWidth={2.6} dot={false} isAnimationActive={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------ Evidence chart: rainfall ----------------------- */

function RainfallCompareChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'rainfall-compare' }> }) {
  const { t } = useUi();
  const data = spec.years.map((year, i) => ({
    year: String(year),
    a: spec.cityA.values[i],
    b: spec.cityB.values[i],
  }));
  const summary = t(
    `Grouped bars compare annual rainfall totals (mm) for ${spec.cityA.name} and ${spec.cityB.name}, ${spec.years[0]}–${spec.years[spec.years.length - 1]}. Mean annual totals: ${spec.cityA.name} ${formatNumber(spec.meanA, 1)} mm, ${spec.cityB.name} ${formatNumber(spec.meanB, 1)} mm.`,
    `समूहित स्तंभ ${spec.cityA.name} और ${spec.cityB.name} की वार्षिक वर्षा कुल (मिमी) की तुलना करते हैं, ${spec.years[0]}–${spec.years[spec.years.length - 1]}। औसत वार्षिक कुल: ${spec.cityA.name} ${formatNumber(spec.meanA, 1)} मिमी, ${spec.cityB.name} ${formatNumber(spec.meanB, 1)} मिमी।`,
  );
  return (
    <ChartFrame title={t('Annual rainfall totals by year', 'वर्ष-वार वार्षिक वर्षा कुल')} subtitle={t('Each bar is the sum of that year’s daily rainfall totals (mm)', 'हर स्तंभ उस वर्ष की दैनिक वर्षा का योग है (मिमी)')} summary={summary} filename={`rainfall-compare-${spec.cityA.name}-${spec.cityB.name}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -4 }} barGap={1}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} tickFormatter={(v: number) => formatNumber(v, 0)} width={54} />
          <Tooltip content={<TooltipBox unit="mm" />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          {spec.meanA !== null ? <ReferenceLine y={spec.meanA} stroke={CHART_COLORS.accent2} strokeDasharray="5 4" label={{ value: `${spec.cityA.name} mean`, position: 'insideTopLeft', fill: CHART_COLORS.accent2, fontSize: 11 }} /> : null}
          {spec.meanB !== null ? <ReferenceLine y={spec.meanB} stroke={CHART_COLORS.warn} strokeDasharray="5 4" label={{ value: `${spec.cityB.name} mean`, position: 'insideTopRight', fill: CHART_COLORS.warn, fontSize: 11 }} /> : null}
          <Bar dataKey="a" name={spec.cityA.name} fill={CHART_COLORS.accent2} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="b" name={spec.cityB.name} fill={CHART_COLORS.warn} radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------- Evidence chart: anomaly ------------------------ */

function AnomalyChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'anomaly' }> }) {
  const { t } = useUi();
  const data = spec.years.map((year, i) => ({ year: String(year), anomaly: spec.anomalies[i] }));
  const summary = t(
    `Yearly temperature anomalies (${spec.unit}) for ${spec.cityName}, relative to the stated baseline mean of ${formatNumber(spec.baselineMean, 1)} ${spec.unit}. Bars above zero are warmer than the baseline, bars below zero are cooler. The dashed line marks the recent-period mean anomaly (${formatSigned(spec.recentMeanAnomaly, 2)} ${spec.unit}).`,
    `${spec.cityName} की वार्षिक तापमान विसंगतियाँ (${spec.unit}), बताए गए आधार औसत ${formatNumber(spec.baselineMean, 1)} ${spec.unit} के सापेक्ष। शून्य से ऊपर के स्तंभ आधार से अधिक गर्म और नीचे के कम गर्म हैं। बिंदुदार रेखा हाल की अवधि की औसत विसंगति (${formatSigned(spec.recentMeanAnomaly, 2)} ${spec.unit}) दिखाती है।`,
  );
  return (
    <ChartFrame title={t(`Temperature anomaly by year — ${spec.cityName}`, `वर्ष-वार तापमान विसंगति — ${spec.cityName}`)} subtitle={t('Anomaly = annual mean − baseline mean', 'विसंगति = वार्षिक औसत − आधार औसत')} summary={summary} filename={`anomaly-${spec.cityName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} tickFormatter={(v: number) => formatSigned(v, 1)} width={48} />
          <Tooltip content={<TooltipBox unit={spec.unit} signed digits={2} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <ReferenceLine y={0} stroke={CHART_COLORS.soft} strokeWidth={1.2} />
          {spec.recentMeanAnomaly !== null ? (
            <ReferenceLine y={spec.recentMeanAnomaly} stroke={CHART_COLORS.accent} strokeDasharray="6 4" strokeWidth={2} label={{ value: t(`Recent mean ${formatSigned(spec.recentMeanAnomaly, 2)}°C`, `हाल का औसत ${formatSigned(spec.recentMeanAnomaly, 2)}°C`), position: 'insideTopLeft', fill: CHART_COLORS.accent, fontSize: 11 }} />
          ) : null}
          <Bar dataKey="anomaly" name={t('Anomaly', 'विसंगति')} radius={[2, 2, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.anomaly !== null && d.anomaly >= 0 ? CHART_COLORS.warn : CHART_COLORS.accent2} />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ---------------------- Evidence chart: Earth-sized ---------------------- */

function EarthSizedHistogramChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'earth-sized-temps' }> }) {
  const { t } = useUi();
  const summary = t(
    `Histogram of equilibrium temperature (K) for ${spec.n} Earth-sized exoplanets with a reported estimate. Bins run from below 150 K to 5,000 K and above; the highlighted bin 250–300 K contains Earth’s blackbody reference of ${spec.earthEqTemp} K. Median ${formatNumber(spec.median, 0)} K.`,
    `${spec.n} पृथ्वी-आकार के बाह्यग्रहों के संतुलन तापमान (K) का हिस्टोग्राम जिनका अनुमान उपलब्ध है। श्रेणियाँ 150 K से कम से 5,000 K और उससे अधिक तक हैं; चिह्नित श्रेणी 250–300 K में पृथ्वी का ब्लैकबॉडी संदर्भ ${spec.earthEqTemp} K आता है। माध्यिका ${formatNumber(spec.median, 0)} K।`,
  );
  return (
    <ChartFrame title={t('Equilibrium temperature of Earth-sized planets', 'पृथ्वी-आकार के ग्रहों का संतुलन तापमान')} subtitle={t(`n = ${spec.n} planets with a reported estimate · radius ${'0.8–1.4 R⊕'}`, `n = ${spec.n} ग्रहों के अनुमान उपलब्ध · त्रिज्या 0.8–1.4 R⊕`)} summary={summary} filename="earth-sized-equilibrium-temperatures">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={spec.bins} margin={{ top: 12, right: 12, bottom: 4, left: -12 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval={0} tick={{ ...axisProps.tick, fontSize: 9.5 }} angle={-28} textAnchor="end" height={48} />
          <YAxis {...axisProps} allowDecimals={false} width={44} />
          <Tooltip content={<TooltipBox unit={t('planets', 'ग्रह')} digits={0} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <ReferenceLine x="250–300" stroke={CHART_COLORS.accent} strokeWidth={0} label={{ value: t(`Earth ref ${spec.earthEqTemp} K`, `पृथ्वी संदर्भ ${spec.earthEqTemp} K`), position: 'insideTop', fill: CHART_COLORS.accent, fontSize: 11 }} />
          <Bar dataKey="count" name={t('Planets', 'ग्रह')} radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {spec.bins.map((bin) => (
              <Cell key={bin.label} fill={bin.label === '250–300' ? CHART_COLORS.accent : CHART_COLORS.accent2} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ----------------------- Evidence chart: TRAPPIST-1 ---------------------- */

function TrappistChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'trappist' }> }) {
  const { t } = useUi();
  const data = spec.planets.map((p) => ({ name: p.name.replace('TRAPPIST-1 ', ''), eqTemp: p.eqTemp }));
  const temps = spec.planets.map((p) => p.eqTemp).filter((v): v is number => v !== null);
  const summary = t(
    `Equilibrium temperature (K) of the seven TRAPPIST-1 planets ordered by orbital period (b innermost to h outermost): ${formatNumber(Math.min(...temps), 1)} K to ${formatNumber(Math.max(...temps), 1)} K, compared with Earth’s blackbody reference of ${spec.earthEqTemp} K (dashed line).`,
    `TRAPPIST-1 के सात ग्रहों का संतुलन तापमान (K), परिक्रमा काल के क्रम में (b सबसे भीतरी से h सबसे बाहरी): ${formatNumber(Math.min(...temps), 1)} K से ${formatNumber(Math.max(...temps), 1)} K, पृथ्वी के ब्लैकबॉडी संदर्भ ${spec.earthEqTemp} K (बिंदुदार रेखा) की तुलना में।`,
  );
  return (
    <ChartFrame title={t('Equilibrium temperature of TRAPPIST-1 planets', 'TRAPPIST-1 ग्रहों का संतुलन तापमान')} subtitle={t('Ordered from innermost (b) to outermost (h)', 'सबसे भीतरी (b) से सबसे बाहरी (h) के क्रम में')} summary={summary} filename="trappist-1-equilibrium-temperatures">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 16, bottom: 4, left: -10 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="name" {...axisProps} />
          <YAxis {...axisProps} domain={[0, 450]} width={44} label={{ value: 'K', angle: 0, position: 'insideTopLeft', fill: CHART_COLORS.soft, fontSize: 11 }} />
          <Tooltip content={<TooltipBox unit="K" />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <ReferenceLine y={spec.earthEqTemp} stroke={CHART_COLORS.accent} strokeDasharray="6 4" strokeWidth={2} label={{ value: t(`Earth blackbody reference ${spec.earthEqTemp} K`, `पृथ्वी ब्लैकबॉडी संदर्भ ${spec.earthEqTemp} K`), position: 'insideTopRight', fill: CHART_COLORS.accent, fontSize: 11 }} />
          <Bar dataKey="eqTemp" name={t('Equilibrium temperature (K)', 'संतुलन तापमान (K)')} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.eqTemp !== null && d.eqTemp >= 200 && d.eqTemp <= 350 ? CHART_COLORS.accent : CHART_COLORS.accent2} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* --------------------- Evidence chart: period compare -------------------- */

function PeriodCompareChart({ spec }: { spec: Extract<EvidenceChartSpec, { kind: 'period-compare' }> }) {
  const { t } = useUi();
  const data = spec.planets.map((p) => ({ name: p.name, period: p.period, shorter: p.period < spec.earthPeriod }));
  const summary = t(
    `Orbital periods in days on a logarithmic scale for the selected planets: ${data.map((d) => `${d.name} ${formatNumber(d.period, 2)} d`).join(', ')}. Dashed line: Earth’s orbital period, ${formatNumber(spec.earthPeriod, 2)} days.`,
    `चयनित ग्रहों के परिक्रमा काल (दिन) लघुगणकीय पैमाने पर: ${data.map((d) => `${d.name} ${formatNumber(d.period, 2)} दिन`).join(', ')}। बिंदुदार रेखा: पृथ्वी का परिक्रमा काल, ${formatNumber(spec.earthPeriod, 2)} दिन।`,
  );
  return (
    <ChartFrame title={t('Orbital period compared with Earth', 'पृथ्वी से तुलना में परिक्रमा काल')} subtitle={t('Logarithmic scale (days) · dashed line = Earth', 'लघुगणकीय पैमाना (दिन) · बिंदुदार रेखा = पृथ्वी')} summary={summary} filename="orbital-period-comparison">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 28, bottom: 4, left: 8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" horizontal={false} />
          <XAxis type="number" scale="log" domain={[1, 10000]} ticks={[1, 10, 100, 1000, 10000]} allowDataOverflow {...axisProps} tickFormatter={(v: number) => `${v}`} />
          <YAxis type="category" dataKey="name" width={112} {...axisProps} tick={{ ...axisProps.tick, fontSize: 11, fontFamily: 'Inter Variable, sans-serif' }} />
          <Tooltip content={<TooltipBox unit={t('days', 'दिन')} digits={2} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <ReferenceLine x={spec.earthPeriod} stroke={CHART_COLORS.accent} strokeDasharray="6 4" strokeWidth={2} label={{ value: t(`Earth ${formatNumber(spec.earthPeriod, 2)} d`, `पृथ्वी ${formatNumber(spec.earthPeriod, 2)} दिन`), position: 'top', fill: CHART_COLORS.accent, fontSize: 11 }} />
          <Bar dataKey="period" name={t('Orbital period (days)', 'परिक्रमा काल (दिन)')} radius={[0, 4, 4, 0]} isAnimationActive={false} barSize={22}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.shorter ? CHART_COLORS.accent : CHART_COLORS.warn} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ---------------------- Dispatcher for evidence charts ------------------- */

export function EvidenceChart({ spec }: { spec: EvidenceChartSpec }) {
  switch (spec.kind) {
    case 'temperature-trend':
      return <TemperatureTrendChart spec={spec} />;
    case 'rainfall-compare':
      return <RainfallCompareChart spec={spec} />;
    case 'anomaly':
      return <AnomalyChart spec={spec} />;
    case 'earth-sized-temps':
      return <EarthSizedHistogramChart spec={spec} />;
    case 'trappist':
      return <TrappistChart spec={spec} />;
    case 'period-compare':
      return <PeriodCompareChart spec={spec} />;
    default: {
      const exhaustive: never = spec;
      return exhaustive;
    }
  }
}

/* --------------------- TRAPPIST-1 orbit schematic (SVG) ------------------ */

/**
 * Labelled schematic illustration of the TRAPPIST-1 system. Orbit spacing follows
 * the square root of the orbital period (Kepler's third law for similar-mass
 * planets around the same star) and assumes circular orbits. It is explicitly
 * NOT to scale and is not an image of the planets.
 */
export function OrbitSchematic({
  planets,
}: {
  planets: { name: string; radius: number | null; eqTemp: number | null; period: number | null }[];
}) {
  const { t } = useUi();
  const withPeriod = planets.filter((p) => p.period !== null) as { name: string; radius: number | null; eqTemp: number | null; period: number }[];
  if (withPeriod.length === 0) return null;
  const sqrtP = withPeriod.map((p) => Math.sqrt(p.period));
  const minS = Math.min(...sqrtP);
  const maxS = Math.max(...sqrtP);
  const cx = 176;
  const cy = 160;
  const rMin = 30;
  const rMax = 138;
  const orbitR = (s: number) => (maxS === minS ? (rMin + rMax) / 2 : rMin + ((s - minS) / (maxS - minS)) * (rMax - rMin));

  const label = t(
    `Schematic orbit diagram of ${withPeriod.length} TRAPPIST-1 planets. Orbital distance from the star increases from the innermost planet b to the outermost h; orbit spacing uses the relative orbital periods and assumes circular orbits. Not to scale.`,
    `TRAPPIST-1 के ${withPeriod.length} ग्रहों का योजनाबद्ध कक्षा-चित्र। तारे से दूरी सबसे भीतरी ग्रह b से सबसे बाहरी h तक बढ़ती है; कक्षाओं का अंतर सापेक्ष परिक्रमा काल पर आधारित है और कक्षाएँ वृत्ताकार मानी गई हैं। पैमाने पर नहीं।`,
  );

  return (
    <figure className="card p-4 sm:p-5">
      <figcaption className="mb-2">
        <h3 className="text-[0.98rem] font-semibold leading-snug">{t('TRAPPIST-1 system — labelled schematic', 'TRAPPIST-1 प्रणाली — नामांकित योजनाबद्ध चित्र')}</h3>
        <p className="mt-0.5 text-xs text-ink-soft">{t('Illustration only: circular orbits, relative spacing by orbital period, not to scale.', 'केवल चित्रण: वृत्ताकार कक्षाएँ, परिक्रमा काल के अनुसार सापेक्ष अंतर, पैमाने पर नहीं।')}</p>
      </figcaption>
      <div className="overflow-x-auto">
        <svg viewBox="0 0 560 330" className="mx-auto h-auto w-full min-w-[420px] max-w-[640px]" role="img" aria-label={label}>
          <rect x="0" y="0" width="560" height="330" rx="14" fill="#E4EAF0" />
          {/* star */}
          <circle cx={cx} cy={cy} r="30" fill={CHART_COLORS.warn} opacity="0.14" />
          <circle cx={cx} cy={cy} r="15" fill={CHART_COLORS.warn} />
          <text x={cx} y={cy + 46} textAnchor="middle" fontSize="11" fontWeight="600" fill={CHART_COLORS.ink}>
            TRAPPIST-1
          </text>
          <text x={cx} y={cy + 60} textAnchor="middle" fontSize="9.5" fill={CHART_COLORS.soft}>
            {t('ultra-cool dwarf star', 'अति-ठंडा बौना तारा')}
          </text>
          {withPeriod.map((p, i) => {
            const r = orbitR(sqrtP[i]);
            const px = cx + r;
            const isEven = i % 2 === 0;
            const letter = p.name.replace('TRAPPIST-1 ', '');
            const dotR = p.radius !== null ? 4.5 + Math.max(0, Math.min(1.5, p.radius - 0.6)) * 2.4 : 6;
            const fill = p.eqTemp !== null && p.eqTemp >= 200 && p.eqTemp <= 350 ? CHART_COLORS.accent : CHART_COLORS.accent2;
            const labelY = isEven ? cy - 13 : cy + 27;
            const lineY = isEven ? cy - 8 : cy + 8;
            return (
              <g key={p.name}>
                <circle cx={cx} cy={cy} r={r} fill="none" stroke={CHART_COLORS.line} strokeWidth="1.1" strokeDasharray="3 4" />
                <line x1={px} y1={lineY} x2={px} y2={isEven ? labelY + 4 : labelY - 10} stroke={CHART_COLORS.soft} strokeWidth="0.9" />
                <circle cx={px} cy={cy} r={dotR} fill={fill} stroke="#FFFFFF" strokeWidth="1.4" />
                <text x={px} y={labelY} textAnchor="middle" fontSize="10.5" fontWeight="650" fill={CHART_COLORS.ink}>
                  {letter}
                  {p.eqTemp !== null ? <tspan fill={CHART_COLORS.soft} fontWeight="500"> · {Math.round(p.eqTemp)} K</tspan> : null}
                </text>
              </g>
            );
          })}
          {/* legend */}
          <g transform="translate(380, 296)">
            <circle cx="6" cy="-3" r="5" fill={CHART_COLORS.accent} />
            <text x="16" y="1" fontSize="10" fill={CHART_COLORS.soft}>200–350 K</text>
            <circle cx="96" cy="-3" r="5" fill={CHART_COLORS.accent2} />
            <text x="106" y="1" fontSize="10" fill={CHART_COLORS.soft}>{t('outside range', 'सीमा से बाहर')}</text>
          </g>
        </svg>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        {t(
          'Dashed circles are orbits; dots are planets coloured by equilibrium temperature (K). Distances along each orbit are schematic and planets are not shown at a common position or true size.',
          'बिंदुदार वृत्त कक्षाएँ हैं; बिंदु संतुलन तापमान (K) के अनुसार रंगे ग्रह हैं। कक्षाओं की दूरी योजनाबद्ध है और ग्रह वास्तविक आकार या एक सामान्य स्थिति में नहीं दिखाए गए हैं।',
        )}
      </p>
    </figure>
  );
}

/* ------------------------ Climate Lab chart set -------------------------- */

export function MonthlyCycleChart({ records, cityName }: { records: MonthlyClimateRecord[]; cityName: string }) {
  const { t } = useUi();
  const data = records.map((r) => ({
    month: r.label,
    temp: r.meanTemp,
    rain: r.meanPrecipTotal,
  }));
  const wettest = records.reduce<MonthlyClimateRecord | null>((best, r) => (best === null || (r.meanPrecipTotal ?? -1) > (best.meanPrecipTotal ?? -1) ? r : best), null);
  const hottest = records.reduce<MonthlyClimateRecord | null>((best, r) => (best === null || (r.meanTemp ?? -99) > (best.meanTemp ?? -99) ? r : best), null);
  const summary = t(
    `Monthly climate for ${cityName}: lines show mean temperature (°C, left axis) and bars show average monthly rainfall totals (mm, right axis). The wettest month is ${wettest?.label ?? '—'} (${formatNumber(wettest?.meanPrecipTotal, 1)} mm on average) and the warmest month is ${hottest?.label ?? '—'} (${formatNumber(hottest?.meanTemp, 1)} °C).`,
    `${cityName} की मासिक जलवायु: रेखा औसत तापमान (°C, बायाँ अक्ष) और स्तंभ औसत मासिक वर्षा कुल (मिमी, दायाँ अक्ष) दिखाते हैं। सबसे अधिक वर्षा वाला महीना ${wettest?.label ?? '—'} (औसतन ${formatNumber(wettest?.meanPrecipTotal, 1)} मिमी) और सबसे गर्म महीना ${hottest?.label ?? '—'} (${formatNumber(hottest?.meanTemp, 1)} °C) है।`,
  );
  const monthlyCsv = () => {
    const header = ['month', 'mean_temp_c', 'mean_monthly_rainfall_mm', 'precip_years_used', 'incomplete_precip_months'];
    const rows = records.map((r) => [r.label, r.meanTemp ?? '', r.meanPrecipTotal ?? '', r.precipYearsUsed, r.precipIncompleteMonths]);
    downloadText(`astrion-monthly-${slugify(cityName)}.csv`, [header, ...rows].map((row) => row.join(',')).join('\n'));
  };
  return (
    <ChartFrame
      title={t(`Monthly climate cycle — ${cityName}`, `मासिक जलवायु चक्र — ${cityName}`)}
      subtitle={t('Mean temperature (line, left) and average monthly rainfall total (bars, right)', 'औसत तापमान (रेखा, बाएँ) और औसत मासिक वर्षा कुल (स्तंभ, दाएँ)')}
      summary={summary}
      filename={`monthly-climate-${cityName}`}
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={monthlyCsv}>
          <Download size={14} aria-hidden="true" />
          CSV
        </button>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 4, left: -10 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="month" {...axisProps} />
          <YAxis yAxisId="temp" {...axisProps} width={44} domain={['auto', 'auto']} tickFormatter={(v: number) => `${formatNumber(v, 0)}°`} />
          <YAxis yAxisId="rain" orientation="right" {...axisProps} width={50} tickFormatter={(v: number) => formatNumber(v, 0)} />
          <Tooltip
            wrapperStyle={tooltipStyle}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null;
              const temp = payload.find((p) => p.dataKey === 'temp')?.value;
              const rain = payload.find((p) => p.dataKey === 'rain')?.value;
              return (
                <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
                  <p className="mono mb-1 font-semibold text-ink">{label}</p>
                  {typeof temp === 'number' ? (
                    <p className="text-ink-soft">{t('Mean temperature', 'औसत तापमान')}: <span className="mono font-semibold text-ink">{formatNumber(temp, 1)} °C</span></p>
                  ) : null}
                  {typeof rain === 'number' ? (
                    <p className="text-ink-soft">{t('Mean monthly rainfall', 'औसत मासिक वर्षा')}: <span className="mono font-semibold text-ink">{formatNumber(rain, 1)} mm</span></p>
                  ) : null}
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Bar yAxisId="rain" dataKey="rain" name={t('Rainfall total (mm)', 'वर्षा कुल (मिमी)')} fill={CHART_COLORS.accent2} fillOpacity={0.72} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Line yAxisId="temp" type="monotone" dataKey="temp" name={t('Mean temperature (°C)', 'औसत तापमान (°C)')} stroke={CHART_COLORS.warn} strokeWidth={2.6} dot={{ r: 2.6, fill: CHART_COLORS.warn, strokeWidth: 0 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function AnnualRainfallChart({ records, cityName, highlightWettest = true }: { records: AnnualClimateRecord[]; cityName: string; highlightWettest?: boolean }) {
  const { t } = useUi();
  const complete = records.filter((r) => r.precipComplete && r.precipTotal !== null);
  const data = records.map((r) => ({ year: String(r.year), total: r.precipComplete ? r.precipTotal : null }));
  const wettest = complete.reduce<AnnualClimateRecord | null>((best, r) => (best === null || (r.precipTotal ?? -1) > (best.precipTotal ?? -1) ? r : best), null);
  const driest = complete.reduce<AnnualClimateRecord | null>((best, r) => (best === null || (r.precipTotal ?? Infinity) < (best.precipTotal ?? Infinity) ? r : best), null);
  const summary = t(
    `Annual rainfall totals (mm) for ${cityName}, ${records[0]?.year ?? ''}–${records[records.length - 1]?.year ?? ''}: each bar sums the daily rainfall for that year. Wettest year: ${wettest?.year ?? '—'} (${formatNumber(wettest?.precipTotal, 1)} mm); driest year: ${driest?.year ?? '—'} (${formatNumber(driest?.precipTotal, 1)} mm).`,
    `${cityName} के वार्षिक वर्षा कुल (मिमी), ${records[0]?.year ?? ''}–${records[records.length - 1]?.year ?? ''}: हर स्तंभ उस वर्ष की दैनिक वर्षा का योग है। सबसे गीला वर्ष: ${wettest?.year ?? '—'} (${formatNumber(wettest?.precipTotal, 1)} मिमी); सबसे शुष्क वर्ष: ${driest?.year ?? '—'} (${formatNumber(driest?.precipTotal, 1)} मिमी)।`,
  );
  return (
    <ChartFrame title={t(`Annual rainfall total — ${cityName}`, `वार्षिक वर्षा कुल — ${cityName}`)} subtitle={t('Sum of daily rainfall in each calendar year (mm)', 'प्रत्येक कैलेंडर वर्ष की दैनिक वर्षा का योग (मिमी)')} summary={summary} filename={`annual-rainfall-${cityName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -6 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} tickFormatter={(v: number) => formatNumber(v, 0)} width={52} />
          <Tooltip content={<TooltipBox unit="mm" digits={1} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <Bar dataKey="total" name={t('Annual rainfall total (mm)', 'वार्षिक वर्षा कुल (मिमी)')} radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {records.map((r) => (
              <Cell key={r.year} fill={highlightWettest && r.year === wettest?.year ? CHART_COLORS.accent : CHART_COLORS.accent2} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function SeasonalRainfallChart({ records, cityName }: { records: SeasonalClimateRecord[]; cityName: string }) {
  const { t } = useUi();
  const data = records.map((r) => ({ season: r.label, rain: r.meanPrecipTotal, years: r.precipYearsUsed }));
  const summary = t(
    `Average seasonal rainfall totals (mm) for ${cityName}: ${records.map((r) => `${r.label} (${r.monthsLabel}) ${formatNumber(r.meanPrecipTotal, 1)} mm`).join('; ')}. Each season is the sum of daily rainfall within that season, averaged across complete years.`,
    `${cityName} के औसत मौसमी वर्षा कुल (मिमी): ${records.map((r) => `${r.label} (${r.monthsLabel}) ${formatNumber(r.meanPrecipTotal, 1)} मिमी`).join('; ')}। हर ऋतु उसके भीतर की दैनिक वर्षा का योग है, जिसका पूर्ण वर्षों में औसत लिया गया है।`,
  );
  return (
    <ChartFrame title={t(`Seasonal rainfall — ${cityName}`, `मौसमी वर्षा — ${cityName}`)} subtitle={t('IMD seasons within a calendar year: Winter, Pre-monsoon, Monsoon, Post-monsoon', 'कैलेंडर वर्ष के भीतर IMD ऋतुएँ: शीत, पूर्व-मानसून, मानसून, उत्तर-मानसून')} summary={summary} filename={`seasonal-rainfall-${cityName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -6 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="season" {...axisProps} tick={{ ...axisProps.tick, fontSize: 11 }} />
          <YAxis {...axisProps} tickFormatter={(v: number) => formatNumber(v, 0)} width={52} />
          <Tooltip content={<TooltipBox unit="mm" digits={1} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <Bar dataKey="rain" name={t('Mean seasonal rainfall total (mm)', 'औसत मौसमी वर्षा कुल (मिमी)')} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.season === 'Monsoon' ? CHART_COLORS.accent : CHART_COLORS.accent2} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function AnnualTemperatureChart({ records, cityName }: { records: AnnualClimateRecord[]; cityName: string }) {
  const { t } = useUi();
  const data = records.map((r) => ({ year: String(r.year), temp: r.tempComplete ? r.meanTemp : null }));
  const complete = data.filter((d) => d.temp !== null);
  const values = complete.map((d) => d.temp as number);
  const summary = t(
    `Annual mean temperature (°C) for ${cityName}, ${records[0]?.year ?? ''}–${records[records.length - 1]?.year ?? ''} (${complete.length} complete years). Range: ${formatNumber(Math.min(...values), 1)} °C to ${formatNumber(Math.max(...values), 1)} °C.`,
    `${cityName} का वार्षिक औसत तापमान (°C), ${records[0]?.year ?? ''}–${records[records.length - 1]?.year ?? ''} (${complete.length} पूर्ण वर्ष)। परास: ${formatNumber(Math.min(...values), 1)} °C से ${formatNumber(Math.max(...values), 1)} °C।`,
  );
  return (
    <ChartFrame title={t(`Annual mean temperature — ${cityName}`, `वार्षिक औसत तापमान — ${cityName}`)} subtitle={t('Each point is the mean of that year’s daily mean temperatures (°C)', 'हर बिंदु उस वर्ष के दैनिक औसत तापमान का औसत है (°C)')} summary={summary} filename={`annual-temperature-${cityName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} domain={['auto', 'auto']} tickFormatter={(v: number) => `${formatNumber(v, 1)}°`} width={52} />
          <Tooltip content={<TooltipBox unit="°C" digits={2} />} wrapperStyle={tooltipStyle} />
          <Line type="monotone" dataKey="temp" name={t('Annual mean temperature (°C)', 'वार्षिक औसत तापमान (°C)')} stroke={CHART_COLORS.accent} strokeWidth={2.2} dot={{ r: 2.4, fill: CHART_COLORS.accent, strokeWidth: 0 }} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* --------------------------- Small bar chart ----------------------------- */

export function SimpleBarChart({
  data,
  xKey,
  yKey,
  name,
  summary,
  title,
  subtitle,
  filename,
  color = CHART_COLORS.accent2,
  horizontal = false,
  unit = '',
  highlightKey,
  highlightValue,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  yKey: string;
  name: string;
  summary: string;
  title: string;
  subtitle?: string;
  filename: string;
  color?: string;
  horizontal?: boolean;
  unit?: string;
  highlightKey?: string;
  highlightValue?: string;
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} summary={summary} filename={filename}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 16, bottom: 4, left: horizontal ? 8 : -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" {...axisProps} allowDecimals={false} />
              <YAxis type="category" dataKey={xKey} width={148} {...axisProps} tick={{ ...axisProps.tick, fontSize: 10.5, fontFamily: 'Inter Variable, sans-serif' }} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} {...axisProps} minTickGap={16} />
              <YAxis {...axisProps} allowDecimals={false} width={46} />
            </>
          )}
          <Tooltip content={<TooltipBox unit={unit} digits={0} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
          <Bar dataKey={yKey} name={name} fill={color} radius={horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]} isAnimationActive={false}>
            {highlightKey && highlightValue
              ? data.map((d, i) => <Cell key={i} fill={String(d[highlightKey]) === highlightValue ? CHART_COLORS.accent : color} />)
              : null}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* -------------------- Generic annual climate series ---------------------- */

export type AnnualSeriesVariable = 'meanTemp' | 'meanTempMax' | 'meanTempMin' | 'precipTotal';

const ANNUAL_SERIES_META: Record<AnnualSeriesVariable, { color: string; bar: boolean }> = {
  meanTemp: { color: CHART_COLORS.accent, bar: false },
  meanTempMax: { color: CHART_COLORS.warn, bar: false },
  meanTempMin: { color: CHART_COLORS.accent2, bar: false },
  precipTotal: { color: CHART_COLORS.accent2, bar: true },
};

export function AnnualSeriesChart({
  records,
  variable,
  cityName,
  variableLabel,
  unit,
}: {
  records: AnnualClimateRecord[];
  variable: AnnualSeriesVariable;
  cityName: string;
  variableLabel: string;
  unit: string;
}) {
  const { t } = useUi();
  const meta = ANNUAL_SERIES_META[variable];
  const isPrecip = variable === 'precipTotal';
  const data = records.map((r) => ({
    year: String(r.year),
    value: isPrecip ? (r.precipComplete ? r.precipTotal : null) : r.tempComplete ? r[variable] : null,
  }));
  const values = data.map((d) => d.value).filter((v): v is number => v !== null);
  const first = records[0]?.year ?? '';
  const last = records[records.length - 1]?.year ?? '';
  const summary = t(
    `${variableLabel} for ${cityName}, ${first}–${last} (${values.length} complete years). Values range from ${formatNumber(Math.min(...values), 1)} to ${formatNumber(Math.max(...values), 1)} ${unit}. Incomplete years are shown as gaps, not zero.`,
    `${cityName} के लिए ${variableLabel}, ${first}–${last} (${values.length} पूर्ण वर्ष)। मान ${formatNumber(Math.min(...values), 1)} से ${formatNumber(Math.max(...values), 1)} ${unit} तक हैं। अपूर्ण वर्ष शून्य नहीं, रिक्त स्थान के रूप में दिखते हैं।`,
  );
  return (
    <ChartFrame
      title={t(`${variableLabel} by year — ${cityName}`, `वर्ष-वार ${variableLabel} — ${cityName}`)}
      subtitle={
        isPrecip
          ? t('Sum of daily rainfall in each calendar year (mm)', 'प्रत्येक कैलेंडर वर्ष की दैनिक वर्षा का योग (मिमी)')
          : t('Each point is the mean of that year’s daily values; incomplete years are gaps', 'हर बिंदु उस वर्ष के दैनिक मानों का औसत है; अपूर्ण वर्ष रिक्त हैं')
      }
      summary={summary}
      filename={`annual-${variable}-${cityName}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        {meta.bar ? (
          <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -6 }}>
            <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="year" {...axisProps} minTickGap={24} />
            <YAxis {...axisProps} tickFormatter={(v: number) => formatNumber(v, 0)} width={52} />
            <Tooltip content={<TooltipBox unit={unit} digits={1} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
            <Bar dataKey="value" name={variableLabel} fill={meta.color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        ) : (
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
            <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="year" {...axisProps} minTickGap={24} />
            <YAxis {...axisProps} domain={['auto', 'auto']} tickFormatter={(v: number) => `${formatNumber(v, 1)}°`} width={52} />
            <Tooltip content={<TooltipBox unit={unit} digits={2} />} wrapperStyle={tooltipStyle} />
            <Line type="monotone" dataKey="value" name={variableLabel} stroke={meta.color} strokeWidth={2.2} dot={{ r: 2.4, fill: meta.color, strokeWidth: 0 }} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
          </ComposedChart>
        )}
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ----------------------- Trend line (any variable) ----------------------- */

export function TrendLineChart({
  points,
  unit,
  title,
  summary,
  filename,
  lineName,
  trendName,
}: {
  points: { label: string; value: number | null; trend: number | null }[];
  unit: string;
  title: string;
  summary: string;
  filename: string;
  lineName: string;
  trendName: string;
}) {
  return (
    <ChartFrame title={title} summary={summary} filename={filename}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} domain={['auto', 'auto']} width={54} tickFormatter={(v: number) => formatNumber(v, 0)} />
          <Tooltip content={<TooltipBox unit={unit} digits={2} />} wrapperStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Line type="monotone" dataKey="trend" name={trendName} stroke={CHART_COLORS.accent2} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} connectNulls />
          <Line type="monotone" dataKey="value" name={lineName} stroke={CHART_COLORS.ink} strokeWidth={1.6} dot={{ r: 2.4, fill: CHART_COLORS.ink, strokeWidth: 0 }} isAnimationActive={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ----------------------- Two-series comparison chart --------------------- */

export function CompareYearsChart({
  data,
  aName,
  bName,
  unit,
  mode,
  title,
  summary,
  filename,
  syncYear = null,
  onSyncYear,
}: {
  data: { year: string; a: number | null; b: number | null }[];
  aName: string;
  bName: string;
  unit: string;
  mode: 'line' | 'bar';
  title: string;
  summary: string;
  filename: string;
  syncYear?: string | null;
  onSyncYear?: (year: string | null) => void;
}) {
  const { t } = useUi();
  const handleMove = (state: unknown) => {
    if (!onSyncYear) return;
    const label = (state as { activeLabel?: string | number } | null)?.activeLabel;
    onSyncYear(label !== undefined && label !== null ? String(label) : null);
  };
  const common = (
    <>
      <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
      <XAxis dataKey="year" {...axisProps} minTickGap={24} />
      <YAxis {...axisProps} domain={mode === 'line' ? ['auto', 'auto'] : [0, 'auto']} tickFormatter={(v: number) => formatNumber(v, 0)} width={54} />
      <Tooltip content={<TooltipBox unit={mode === 'line' ? '°C' : unit} digits={mode === 'line' ? 2 : 0} />} wrapperStyle={tooltipStyle} cursor={{ fill: 'rgba(82,97,109,0.08)' }} />
      <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
      {syncYear ? <ReferenceLine x={syncYear} stroke={CHART_COLORS.soft} strokeDasharray="3 3" strokeWidth={1.2} /> : null}
    </>
  );
  return (
    <ChartFrame title={title} subtitle={t('Values for complete years only; incomplete years appear as gaps', 'केवल पूर्ण वर्षों के मान; अपूर्ण वर्ष रिक्त दिखते हैं')} summary={summary} filename={filename}>
      <ResponsiveContainer width="100%" height="100%">
        {mode === 'bar' ? (
          <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -4 }} barGap={1} onMouseMove={handleMove} onMouseLeave={() => onSyncYear?.(null)}>
            {common}
            <Bar dataKey="a" name={aName} fill={CHART_COLORS.accent2} radius={[2, 2, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="b" name={bName} fill={CHART_COLORS.warn} radius={[0, 0, 0, 0]} isAnimationActive={false} />
          </BarChart>
        ) : (
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }} onMouseMove={handleMove} onMouseLeave={() => onSyncYear?.(null)}>
            {common}
            <Line type="monotone" dataKey="a" name={aName} stroke={CHART_COLORS.accent2} strokeWidth={2.2} dot={{ r: 2.2, fill: CHART_COLORS.accent2, strokeWidth: 0 }} isAnimationActive={false} connectNulls={false} />
            <Line type="monotone" dataKey="b" name={bName} stroke={CHART_COLORS.warn} strokeWidth={2.2} dot={{ r: 2.2, fill: CHART_COLORS.warn, strokeWidth: 0 }} isAnimationActive={false} connectNulls={false} />
          </ComposedChart>
        )}
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------ Period-comparison chart ------------------------ */

export function TwoPeriodChart({
  data,
  firstLabel,
  secondLabel,
  unit,
  title,
  summary,
  filename,
}: {
  data: { year: string; first: number | null; second: number | null }[];
  firstLabel: string;
  secondLabel: string;
  unit: string;
  title: string;
  summary: string;
  filename: string;
}) {
  return (
    <ChartFrame title={title} summary={summary} filename={filename}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="year" {...axisProps} minTickGap={20} />
          <YAxis {...axisProps} domain={['auto', 'auto']} tickFormatter={(v: number) => formatNumber(v, 0)} width={54} />
          <Tooltip content={<TooltipBox unit={unit} digits={2} />} wrapperStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <ReferenceLine x={String(data.find((d) => d.second !== null)?.year ?? '')} stroke={CHART_COLORS.warn} strokeDasharray="5 4" label={{ value: secondLabel, position: 'insideTopRight', fill: CHART_COLORS.warn, fontSize: 11 }} />
          <Line type="monotone" dataKey="first" name={firstLabel} stroke={CHART_COLORS.accent2} strokeWidth={2.2} dot={{ r: 2.2, fill: CHART_COLORS.accent2, strokeWidth: 0 }} isAnimationActive={false} connectNulls={false} />
          <Line type="monotone" dataKey="second" name={secondLabel} stroke={CHART_COLORS.warn} strokeWidth={2.2} dot={{ r: 2.2, fill: CHART_COLORS.warn, strokeWidth: 0 }} isAnimationActive={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
