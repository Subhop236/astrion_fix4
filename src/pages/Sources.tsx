/** Sources & Methods — a compact reference library: providers, coverage, formulas, thresholds, worked examples and limits. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookMarked,
  Calculator,
  ExternalLink,
  FlaskConical,
  FunctionSquare,
  Image as ImageIcon,
  Radio,
  Scale,
  Search,
  ShieldAlert,
  Sigma,
} from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';
import { useDataStore } from '../app/store';
import { aggregateAnnual } from '../engine/statistics/climate';
import { mean } from '../engine/statistics/core';
import { formatCount, formatDateTimeUtc, formatNumber, formatSigned } from '../utils/format';

function ExternalLinkRow({ label, url, note }: { label: string; url: string; note?: string }) {
  return (
    <li className="leading-relaxed">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-[0.78rem] font-medium text-accent-strong underline decoration-accent/40 underline-offset-2"
      >
        {label}
        <ExternalLink size={12} aria-hidden="true" />
      </a>
      {note ? <span className="block text-[0.7rem] leading-snug text-ink-soft">{note}</span> : null}
    </li>
  );
}

function Formula({ children }: { children: string }) {
  return <p className="mono inset-field mt-2 overflow-x-auto px-3 py-2 text-[0.78rem] leading-relaxed text-ink">{children}</p>;
}

interface MethodCard {
  id: string;
  group: 'climate' | 'space';
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  formula: string;
}

const METHODS: MethodCard[] = [
  {
    id: 'daily-mean',
    group: 'climate',
    title: 'Daily mean temperature → annual, monthly, seasonal',
    titleHi: 'दैनिक औसत तापमान → वार्षिक, मासिक, मौसमी',
    summary: 'Arithmetic mean of available daily tmean values in the period. A year is complete for temperature only when all 365 or 366 days have a value; incomplete years are excluded from averages, trends and anomalies.',
    summaryHi: 'अवधि के उपलब्ध दैनिक tmean मानों का अंकगणितीय औसत। कोई वर्ष तापमान के लिए तभी पूर्ण है जब सभी 365 या 366 दिनों का मान हो; अपूर्ण वर्ष औसत, प्रवृत्ति और विसंगति से बाहर रहते हैं।',
    formula: 'mean = (x₁ + x₂ + … + xₙ) / n',
  },
  {
    id: 'rainfall-totals',
    group: 'climate',
    title: 'Rainfall totals (never an average of daily rainfall)',
    titleHi: 'वर्षा कुल (दैनिक वर्षा का औसत कभी नहीं)',
    summary: 'Annual rainfall is the sum of daily precipitation totals in the year. Monthly and seasonal rainfall sum the days within that month or season for each year, then average those totals across complete years. Rainy days count days with precipitation ≥ 2.5 mm (IMD).',
    summaryHi: 'वार्षिक वर्षा वर्ष के दैनिक वर्षा कुलों का योग है। मासिक और मौसमी वर्षा हर वर्ष उस महीने या ऋतु के दिनों को जोड़ती है, फिर पूर्ण वर्षों में उन कुलों का औसत लेती है। वर्षा दिवस वे दिन हैं जिनमें वर्षा ≥ 2.5 मिमी (IMD) हो।',
    formula: 'annual total = Σ daily precipitation · mean annual = (Σ annual totals) / complete years',
  },
  {
    id: 'seasons',
    group: 'climate',
    title: 'Seasons (IMD, within a calendar year)',
    titleHi: 'ऋतुएँ (IMD, कैलेंडर वर्ष के भीतर)',
    summary: 'Winter: January–February · Pre-monsoon: March–May · Monsoon: June–September · Post-monsoon: October–December. A trailing winter is split across calendar years so that every season belongs to one calendar year.',
    summaryHi: 'शीत: जनवरी–फरवरी · पूर्व-मानसून: मार्च–मई · मानसून: जून–सितंबर · उत्तर-मानसून: अक्टूबर–दिसंबर। परंपरा के अनुसार सर्दी कैलेंडर वर्षों में विभाजित होती है ताकि हर ऋतु एक ही कैलेंडर वर्ष की हो।',
    formula: 'Winter = Jan–Feb · Pre-monsoon = Mar–May · Monsoon = Jun–Sep · Post-monsoon = Oct–Dec',
  },
  {
    id: 'anomaly',
    group: 'climate',
    title: 'Anomalies and baseline',
    titleHi: 'विसंगति और आधार',
    summary: 'The baseline mean is the mean of complete annual values inside the stated baseline period (default 1991–2020). Anomaly = annual value − baseline mean. For rainfall, percent anomaly = anomaly ÷ baseline mean × 100. Changing the baseline changes the anomaly, so the baseline is always displayed with it.',
    summaryHi: 'आधार औसत बताई गई आधार अवधि (डिफ़ॉल्ट 1991–2020) के भीतर पूर्ण वार्षिक मानों का औसत है। विसंगति = वार्षिक मान − आधार औसत। वर्षा के लिए, प्रतिशत विसंगति = विसंगति ÷ आधार औसत × 100। आधार बदलने से विसंगति बदलती है, इसलिए आधार सदैव साथ दिखाया जाता है।',
    formula: 'anomaly = value − baseline mean · percent anomaly = (value − baseline mean) / baseline mean × 100',
  },
  {
    id: 'trend',
    group: 'climate',
    title: 'Linear trend (ordinary least squares)',
    titleHi: 'रेखीय प्रवृत्ति (साधारण न्यूनतम वर्ग)',
    summary: 'Annual values are regressed on calendar year using complete years only. Slope is reported per year and per decade (×10); total fitted change = slope per year × (last year − first year). The 95% confidence interval for the slope is slope ± t(0.975, n − 2) × SE(slope). R² is the fraction of year-to-year variance explained by the line.',
    summaryHi: 'वार्षिक मानों का कैलेंडर वर्ष पर प्रतिगमन केवल पूर्ण वर्षों से किया जाता है। ढलान प्रति वर्ष और प्रति दशक (×10) बताई जाती है; कुल समायोजित परिवर्तन = प्रति वर्ष ढलान × (अंतिम वर्ष − पहला वर्ष)। ढलान का 95% विश्वास अंतराल = ढलान ± t(0.975, n − 2) × SE(ढलान)। R² रेखा द्वारा समझाए गए वर्ष-दर-वर्ष प्रसरण का अंश है।',
    formula: 'b = Σ(xᵢ − x̄)(yᵢ − ȳ) / Σ(xᵢ − x̄)² · a = ȳ − b·x̄ · CI₉₅ = b ± t₀.₉₇₅,ₙ₋₂ · SE(b)',
  },
  {
    id: 'moving-average',
    group: 'climate',
    title: '5-year moving average',
    titleHi: '5-वर्षीय चल औसत',
    summary: 'Trailing mean of the five most recent annual values, shown only when five consecutive complete years exist. It is a visual smoothing aid and not a forecast.',
    summaryHi: 'पाँच सबसे हाल के वार्षिक मानों का पूर्ववर्ती औसत, जो लगातार पाँच पूर्ण वर्ष होने पर ही दिखाया जाता है। यह दृश्य सुगमता का साधन है, भविष्यवाणी नहीं।',
    formula: 'MA₅(Y) = (v(Y−4) + v(Y−3) + v(Y−2) + v(Y−1) + v(Y)) / 5',
  },
  {
    id: 'earth-sized',
    group: 'space',
    title: 'Earth-sized working definition: 0.8–1.4 R⊕',
    titleHi: 'पृथ्वी-आकार कार्य-परिभाषा: 0.8–1.4 R⊕',
    summary: 'Counts, medians and ranges use only reported (non-null) values; missing values are counted separately. Earth-sized is ASTRION’s working definition: radius 0.8–1.4 R⊕. A planet is shorter-period when its reported orbital period is less than Earth’s sidereal period, 365.256 days (a reference constant, not an archive row).',
    summaryHi: 'गिनती, माध्यिका और परास केवल उपलब्ध (non-null) मानों का उपयोग करते हैं; अनुपलब्ध मान अलग गिने जाते हैं। पृथ्वी-आकार ASTRION की कार्य-परिभाषा है: त्रिज्या 0.8–1.4 R⊕। कोई ग्रह कम-परिक्रमा-काल वाला तब है जब उसका बताया गया परिक्रमा काल पृथ्वी के नक्षत्रीय काल 365.256 दिन (संदर्भ स्थिरांक, आर्काइव पंक्ति नहीं) से कम हो।',
    formula: 'Earth-sized: 0.8 ≤ R / R⊕ ≤ 1.4 · shorter period: P < 365.256 d · uncertainty: value (+upper / −lower)',
  },
  {
    id: 'eq-temp',
    group: 'space',
    title: 'Equilibrium temperature and flux (from the archive)',
    titleHi: 'संतुलन तापमान और फ्लक्स (आर्काइव से)',
    summary: 'ASTRION does not recompute these values. PSCompPars provides the blackbody equilibrium temperature pl_eqt (K) and incident stellar flux pl_insol (in Earth flux units, S⊕). They ignore albedo, atmosphere and internal heat and are not surface temperatures.',
    summaryHi: 'ASTRION इन मानों को दोबारा नहीं निकालता। PSCompPars ब्लैकबॉडी संतुलन तापमान pl_eqt (K) और आपतित तारकीय फ्लक्स pl_insol (पृथ्वी फ्लक्स इकाई, S⊕ में) देता है। ये एल्बिडो, वायुमंडल और आंतरिक ऊष्मा को अनदेखा करते हैं और सतह का तापमान नहीं हैं।',
    formula: 'T_eq ≈ T_star · √(R_star / 2a) · (1 − A)^(1/4)  [archive blackbody model; albedo A ignored in pl_eqt]',
  },
];

const LIMIT_LIST: { en: string; hi: string; body: string; bodyHi: string }[] = [
  {
    en: 'No causal claims from local trends',
    hi: 'स्थानीय प्रवृत्तियों से कोई कारण-दावा नहीं',
    body: 'A warming trend in a city does not show why it warmed. The datasets contain no emissions, aerosol, land-use or atmospheric-composition variables, so ASTRION never attributes a trend to a cause.',
    bodyHi: 'किसी शहर में गर्म होने की प्रवृत्ति यह नहीं दिखाती कि वह क्यों गर्म हुआ। डेटासेट में उत्सर्जन, एरोसोल, भूमि-उपयोग या वायुमंडलीय संरचना के चर नहीं हैं, इसलिए ASTRION प्रवृत्ति का कारण कभी नहीं बताता।',
  },
  {
    en: 'No future predictions',
    hi: 'कोई भविष्यवाणी नहीं',
    body: 'Trends describe the selected past period only. A fitted line is a summary, not a forecast, and the app produces no projections.',
    bodyHi: 'प्रवृत्तियाँ केवल चयनित भूतकाल की अवधि बताती हैं। निकाली गई रेखा सारांश है, भविष्यवाणी नहीं, और ऐप कोई अनुमान नहीं देता।',
  },
  {
    en: 'A local trend is not a global trend',
    hi: 'स्थानीय प्रवृत्ति वैश्विक प्रवृत्ति नहीं है',
    body: 'Eight Indian cities cannot represent the country or the planet. Gridded ERA5 values describe a ~0.25° cell and may differ from a local weather station.',
    bodyHi: 'आठ भारतीय शहर देश या ग्रह का प्रतिनिधित्व नहीं कर सकते। ERA5 के ग्रिड मान ~0.25° सेल का वर्णन करते हैं और स्थानीय मौसम केंद्र से भिन्न हो सकते हैं।',
  },
  {
    en: 'No habitability or Earth-like claims',
    hi: 'निवास-योग्यता या पृथ्वी-जैसा होने का कोई दावा नहीं',
    body: 'Radius and equilibrium temperature alone cannot establish habitability. “Earth-sized” is only a size label; equilibrium temperature is a blackbody estimate, not a surface temperature.',
    bodyHi: 'केवल त्रिज्या और संतुलन तापमान निवास-योग्यता सिद्ध नहीं कर सकते। “पृथ्वी-आकार” केवल आकार का लेबल है; संतुलन तापमान ब्लैकबॉडी अनुमान है, सतह का तापमान नहीं।',
  },
  {
    en: 'Detection bias in the exoplanet catalogue',
    hi: 'बाह्यग्रह कैटलॉग में खोज पक्षपात',
    body: 'Transit and radial-velocity surveys find some kinds of planets more easily than others, so catalogue counts and distributions reflect detectability as well as what exists.',
    bodyHi: 'ट्रांज़िट और रेडियल वेग सर्वे कुछ प्रकार के ग्रहों को दूसरों से आसानी से ढूँढते हैं, इसलिए कैटलॉग की गिनती और वितरण वास्तविकता के साथ-साथ पता-लगने की आसानी भी दर्शाते हैं।',
  },
  {
    en: 'Uncertainties are shown, not propagated',
    hi: 'अनिश्चितताएँ दिखाई जाती हैं, आगे नहीं बढ़ाई जातीं',
    body: 'Exoplanet uncertainties are displayed next to values but are not carried through counts, medians or ratios. ERA5 values in the snapshot have no per-cell uncertainty. Imported CSVs are the user’s own data and are not validated for scientific use.',
    bodyHi: 'बाह्यग्रह अनिश्चितताएँ मानों के पास दिखाई जाती हैं परंतु गिनती, माध्यिका या अनुपात में आगे नहीं बढ़ाई जातीं। स्नैपशॉट के ERA5 मानों में प्रति-सेल अनिश्चितता नहीं है। आयातित CSV उपयोगकर्ता का अपना डेटा है और वैज्ञानिक उपयोग के लिए सत्यापित नहीं है।',
  },
  {
    en: 'Snapshot age',
    hi: 'स्नैपशॉट की आयु',
    body: 'The bundled datasets were retrieved on the date shown above and do not update automatically. Climate data for a requested range can be refreshed explicitly from Open-Meteo; the exoplanet catalogue is a fixed snapshot and is never labelled real-time. Current weather and ISS panels are optional live lookups, not dataset refreshes.',
    bodyHi: 'बंडल डेटासेट ऊपर दिखाई गई तारीख को प्राप्त किए गए थे और अपने आप अपडेट नहीं होते। माँगी गई अवधि का जलवायु डेटा Open-Meteo से स्पष्ट रूप से ताज़ा किया जा सकता है; बाह्यग्रह कैटलॉग स्थिर स्नैपशॉट है और उसे कभी रीयल-टाइम नहीं कहा जाता। अलग वर्तमान-मौसम और ISS पैनल वैकल्पिक लाइव जाँच हैं, डेटासेट रिफ़्रेश नहीं।',
  },
  {
    en: 'No AI model writes the explanations',
    hi: 'व्याख्याएँ कोई AI मॉडल नहीं लिखता',
    body: 'Explanations are template sentences filled with computed numbers in English and Hindi at three reading levels. The keyword matcher is a small rule table and answers “not supported” to anything outside the six guided questions.',
    bodyHi: 'व्याख्याएँ अंग्रेज़ी और हिंदी में तीन पठन स्तरों पर गणना की गई संख्याओं से भरे टेम्पलेट वाक्य हैं। कीवर्ड मैचर एक छोटी नियम तालिका है और छह निर्देशित प्रश्नों से बाहर की किसी भी बात का उत्तर “समर्थित नहीं” देता है।',
  },
];

/* ------------------------------ Worked example ---------------------------- */

function AnomalyWorkedExample() {
  const { t, language } = useUi();
  const climate = useDataStore((s) => s.climate);
  const [baseline, setBaseline] = useState<'1991-2020' | '1991-2000' | '2001-2020'>('1991-2020');

  const example = useMemo(() => {
    if (!climate) return null;
    const city = climate.cities.find((c) => c.id === 'jamshedpur') ?? climate.cities[0];
    const all = aggregateAnnual(city, climate.dates, 1991, 2025);
    const complete = all.filter((r) => r.tempComplete && r.meanTemp !== null);
    const [bStart, bEnd] = baseline.split('-').map(Number);
    const baseYears = complete.filter((r) => r.year >= bStart && r.year <= bEnd);
    const baseMean = mean(baseYears.map((r) => r.meanTemp));
    const recent = complete.filter((r) => r.year >= 2021 && r.year <= 2025);
    const recentMean = mean(recent.map((r) => r.meanTemp));
    if (baseMean === null || recentMean === null) return null;
    return {
      cityName: city.name,
      baseMean,
      recentMean,
      anomaly: recentMean - baseMean,
      baseCount: baseYears.length,
      recentCount: recent.length,
    };
  }, [climate, baseline]);

  return (
    <div className="surface-soft min-w-0 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Calculator size={15} className="text-accent" aria-hidden="true" />
        {t('Worked example — same years, different baseline', 'हल किया उदाहरण — वही वर्ष, अलग आधार')}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
        {t(
          'Step 1: average complete annual temperatures inside the baseline. Step 2: average the recent complete years (2021–2025). Step 3: subtract.',
          'चरण 1: आधार के भीतर पूर्ण वार्षिक तापमानों का औसत। चरण 2: हाल के पूर्ण वर्षों (2021–2025) का औसत। चरण 3: घटाइए।',
        )}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label={t('Baseline for worked example', 'हल उदाहरण के लिए आधार')}>
        {(['1991-2000', '1991-2020', '2001-2020'] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            className={`chip !py-1 text-[0.7rem] ${baseline === preset ? 'chip-active' : ''}`}
            aria-pressed={baseline === preset}
            onClick={() => setBaseline(preset)}
          >
            {preset.replace('-', '–')}
          </button>
        ))}
      </div>
      {example ? (
        <div className="mt-3" data-testid="worked-anomaly-example">
          <ol className="space-y-1.5 text-xs leading-relaxed text-ink">
            <li>
              <span className="mono text-accent-strong">1.</span>{' '}
              {t(
                `${example.cityName} baseline (${baseline.replace('-', '–')}, ${example.baseCount} complete years): ${formatNumber(example.baseMean, 2)} °C`,
                `${example.cityName} आधार (${baseline.replace('-', '–')}, ${example.baseCount} पूर्ण वर्ष): ${formatNumber(example.baseMean, 2)} °C`,
              )}
            </li>
            <li>
              <span className="mono text-accent-strong">2.</span>{' '}
              {t(
                `Recent complete years (2021–2025, ${example.recentCount} years): ${formatNumber(example.recentMean, 2)} °C`,
                `हाल के पूर्ण वर्ष (2021–2025, ${example.recentCount} वर्ष): ${formatNumber(example.recentMean, 2)} °C`,
              )}
            </li>
            <li>
              <span className="mono text-accent-strong">3.</span>{' '}
              {t(
                `Anomaly = ${formatNumber(example.recentMean, 2)} − ${formatNumber(example.baseMean, 2)} = ${formatSigned(example.anomaly, 2)} °C`,
                `विसंगति = ${formatNumber(example.recentMean, 2)} − ${formatNumber(example.baseMean, 2)} = ${formatSigned(example.anomaly, 2)} °C`,
              )}
            </li>
          </ol>
          <p className="mt-2 text-[0.7rem] leading-relaxed text-ink-soft">
            {t(
              'The recent temperatures did not change. Only the reference period changed, so the anomaly changed. The baseline is always named next to an anomaly.',
              'हाल के तापमान नहीं बदले। केवल संदर्भ अवधि बदली, इसलिए विसंगति बदली। विसंगति के साथ आधार सदैव लिखा जाता है।',
            )}
          </p>
          <Link to="/evidence?q=climate-baseline-anomaly" className="btn btn-secondary btn-sm mt-2.5">
            {t('Run the baseline experiment', 'आधार प्रयोग चलाइए')} →
          </Link>
        </div>
      ) : (
        <p className="mt-3 text-xs text-ink-soft">{t('Loading climate snapshot…', 'जलवायु स्नैपशॉट लोड हो रहा है…')}</p>
      )}
      <p className="sr-only">{language === 'hi' ? 'आधार बदलने पर विसंगति बदलती है।' : 'Changing the baseline changes the anomaly.'}</p>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function SourcesPage() {
  const { t, language } = useUi();
  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | 'climate' | 'space'>('all');
  const [openMethod, setOpenMethod] = useState<string | null>('earth-sized');

  usePageTitle(t('Sources & Methods', 'स्रोत और विधियाँ'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const methods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return METHODS.filter((m) => {
      if (group !== 'all' && m.group !== group) return false;
      if (!q) return true;
      return `${m.title} ${m.titleHi} ${m.summary} ${m.summaryHi} ${m.formula}`.toLowerCase().includes(q);
    });
  }, [query, group]);

  const earthSizedShare = useMemo(() => {
    if (!exoplanets) return null;
    const withRadius = exoplanets.planets.filter((p) => p.radius !== null && p.radius > 0);
    const earthSized = withRadius.filter((p) => p.radius !== null && p.radius >= 0.8 && p.radius <= 1.4);
    const withEq = earthSized.filter((p) => p.eqTemp !== null);
    return { withRadius: withRadius.length, earthSized: earthSized.length, withEq: withEq.length };
  }, [exoplanets]);

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Reference library', 'संदर्भ पुस्तकालय')}</p>
          <h1 className="h-page text-ink">{t('Sources & Methods', 'स्रोत और विधियाँ')}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
            {t(
              'Every formula is implemented in the open-source reasoning engine and covered by tests. Search the methods, check providers and coverage, or open a formula to see its limits.',
              'हर सूत्र ओपन-सोर्स तर्क इंजन में लागू है और परीक्षणों से जाँचा गया है। विधियाँ खोजिए, प्रदाता और कवरेज देखिए, या सूत्र खोलकर उसकी सीमाएँ पढ़िए।',
            )}
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input
            type="search"
            className="input !pl-9 !py-2 text-sm"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search methodology…', 'विधि खोजें…')}
            aria-label={t('Search methodology and formulas', 'विधि और सूत्र खोजें')}
            data-testid="sources-search"
          />
        </div>
      </header>

      <div className="space-y-4">
        {/* 1 · Data sources */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="sources-data">
          <h2 id="sources-data" className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
            <BookMarked size={17} className="text-accent" aria-hidden="true" />
            {t('Data sources & coverage', 'डेटा स्रोत और कवरेज')}
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            <article className="surface-soft min-w-0 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{t('Climate · Open-Meteo Historical Weather API (ERA5)', 'जलवायु · Open-Meteo ऐतिहासिक मौसम API (ERA5)')}</h3>
                <span className="badge bg-success-soft text-[0.64rem] text-[#0c5650]">CC BY 4.0</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                {t(
                  'Daily values for eight Indian cities from 1 January 1991 to 31 December 2025: model=era5, timezone Asia/Kolkata, four daily variables (mean, max, min temperature at 2 m, precipitation sum). Each value describes the ERA5 grid cell (~0.25°) nearest the city centre, not a local weather station.',
                  'आठ भारतीय शहरों के दैनिक मान, 1 जनवरी 1991 से 31 दिसंबर 2025 तक: model=era5, timezone Asia/Kolkata, चार दैनिक चर (2 मी पर औसत, अधिकतम, न्यूनतम तापमान, वर्षा योग)। हर मान शहर केंद्र के निकटतम ERA5 ग्रिड सेल (~0.25°) का वर्णन करता है, स्थानीय मौसम केंद्र का नहीं।',
                )}
              </p>
              <dl className="mt-2.5 grid grid-cols-2 gap-2 text-[0.7rem] sm:grid-cols-3">
                <div className="inset-field px-2.5 py-1.5">
                  <dt className="text-ink-soft">{t('Days × cities', 'दिन × शहर')}</dt>
                  <dd className="mono mt-0.5 font-semibold text-ink">{climate ? formatCount(climate.dates.length * climate.cities.length) : '—'}</dd>
                </div>
                <div className="inset-field px-2.5 py-1.5">
                  <dt className="text-ink-soft">{t('Complete years', 'पूर्ण वर्ष')}</dt>
                  <dd className="mono mt-0.5 font-semibold text-ink">{climate ? climate.retrieval.period.completeYears : '—'}</dd>
                </div>
                <div className="inset-field col-span-2 px-2.5 py-1.5 sm:col-span-1">
                  <dt className="text-ink-soft">{t('Retrieved', 'प्राप्त')}</dt>
                  <dd className="mono mt-0.5 truncate font-semibold text-ink" title={climate ? formatDateTimeUtc(climate.retrieval.retrievedAt) : ''}>
                    {climate ? formatDateTimeUtc(climate.retrieval.retrievedAt).split(',')[0] : '—'}
                  </dd>
                </div>
              </dl>
              <ul className="mt-2.5 space-y-1.5">
                <ExternalLinkRow label="Open-Meteo Historical Weather API documentation" url="https://open-meteo.com/en/docs/historical-weather-api" />
                <ExternalLinkRow label="Open-Meteo licence (CC BY 4.0)" url="https://open-meteo.com/en/license" note={t('Attribution: “Weather data by Open-Meteo.com”.', 'श्रेय: “Weather data by Open-Meteo.com”।')} />
                <ExternalLinkRow label="ERA5 reanalysis — ECMWF / Copernicus Climate Change Service" url="https://www.ecmwf.int/en/forecasts/dataset/ecmwf-reanalysis-v5" note={t('“Contains modified Copernicus Climate Change Service information.” Neither Open-Meteo nor ECMWF endorses ASTRION.', '“Contains modified Copernicus Climate Change Service information.” Open-Meteo या ECMWF में से कोई ASTRION का समर्थन नहीं करता।')} />
                <ExternalLinkRow label="India Meteorological Department (IMD)" url="https://mausam.imd.gov.in/" note={t('Source of the rainy-day (≥ 2.5 mm) and seasonal conventions.', 'वर्षा दिवस (≥ 2.5 मिमी) और ऋतु परंपराओं का स्रोत।')} />
              </ul>
            </article>

            <article className="surface-soft min-w-0 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{t('Space · NASA Exoplanet Archive PSCompPars (TAP)', 'अंतरिक्ष · NASA Exoplanet Archive PSCompPars (TAP)')}</h3>
                <span className="badge bg-surface text-[0.64rem] text-ink-soft">PSCompPars</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                {t(
                  'Confirmed planets from the Planetary Systems Composite Parameters table via the archive’s TAP service. Fields keep their archive names in the snapshot metadata (pl_name → name, pl_rade → radius, pl_bmasse → mass, pl_orbper → period, pl_eqt → equilibrium temperature, pl_insol → incident flux, st_teff → stellar temperature).',
                  'आर्काइव की TAP सेवा से Planetary Systems Composite Parameters तालिका के पुष्ट ग्रह। स्नैपशॉट मेटाडेटा में क्षेत्रों के आर्काइव नाम रखे जाते हैं (pl_name → name, pl_rade → त्रिज्या, pl_bmasse → द्रव्यमान, pl_orbper → काल, pl_eqt → संतुलन तापमान, pl_insol → आपतित फ्लक्स, st_teff → तारे का तापमान)।',
                )}
              </p>
              <dl className="mt-2.5 grid grid-cols-2 gap-2 text-[0.7rem] sm:grid-cols-3">
                <div className="inset-field px-2.5 py-1.5">
                  <dt className="text-ink-soft">{t('Planets', 'ग्रह')}</dt>
                  <dd className="mono mt-0.5 font-semibold text-ink">{exoplanets ? formatCount(exoplanets.planets.length) : '—'}</dd>
                </div>
                <div className="inset-field px-2.5 py-1.5">
                  <dt className="text-ink-soft">{t('Earth-sized (0.8–1.4 R⊕)', 'पृथ्वी-आकार (0.8–1.4 R⊕)')}</dt>
                  <dd className="mono mt-0.5 font-semibold text-ink">{earthSizedShare ? formatCount(earthSizedShare.earthSized) : '—'}</dd>
                </div>
                <div className="inset-field col-span-2 px-2.5 py-1.5 sm:col-span-1">
                  <dt className="text-ink-soft">{t('Retrieved', 'प्राप्त')}</dt>
                  <dd className="mono mt-0.5 truncate font-semibold text-ink" title={exoplanets ? formatDateTimeUtc(exoplanets.retrieval.retrievedAt) : ''}>
                    {exoplanets ? formatDateTimeUtc(exoplanets.retrieval.retrievedAt).split(',')[0] : '—'}
                  </dd>
                </div>
              </dl>
              <ul className="mt-2.5 space-y-1.5">
                <ExternalLinkRow label="NASA Exoplanet Archive" url="https://exoplanetarchive.ipac.caltech.edu/" />
                <ExternalLinkRow label="PSCompPars table documentation" url="https://exoplanetarchive.ipac.caltech.edu/docs/API_PSCompPars_columns.html" />
                <ExternalLinkRow label="Archive acknowledgement guidance" url="https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html" note={t('Attribution: “Data from the NASA Exoplanet Archive, California Institute of Technology.” NASA Exoplanet Archive does not endorse ASTRION.', 'श्रेय: “Data from the NASA Exoplanet Archive, California Institute of Technology.” NASA Exoplanet Archive ASTRION का समर्थन नहीं करता।')} />
                <ExternalLinkRow label="NASA media and image use policy" url="https://www.nasa.gov/nasa-brand-center/images-and-media/" note={t('Archive data are publicly available for research and education; cite the archive and original papers.', 'आर्काइव डेटा शोध और शिक्षा के लिए सार्वजनिक हैं; आर्काइव और मूल शोध-पत्रों का उद्धरण दीजिए।')} />
              </ul>
            </article>
          </div>
          <p className="mt-3 border-t border-line/60 pt-2.5 text-[0.7rem] leading-relaxed text-ink-soft">
            {t(
              'Reference constants for comparison only: Earth radius 1 R⊕, mass 1 M⊕, sidereal period 365.256 days, insolation 1 S⊕, equilibrium temperature 255 K, host-star effective temperature 5,772 K. They are labelled as constants and never mixed into archive rows.',
              'केवल तुलना के संदर्भ स्थिरांक: पृथ्वी त्रिज्या 1 R⊕, द्रव्यमान 1 M⊕, नक्षत्रीय काल 365.256 दिन, फ्लक्स 1 S⊕, संतुलन तापमान 255 K, तारे का प्रभावी तापमान 5,772 K। ये स्थिरांक चिह्नित हैं और आर्काइव पंक्तियों में कभी नहीं मिलाए जाते।',
            )}
          </p>
        </section>

        {/* 2 · Formulas & methods */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="methods-formulas">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="methods-formulas" className="flex items-center gap-2 text-base font-bold text-ink">
              <FunctionSquare size={17} className="text-accent" aria-hidden="true" />
              {t('Formulas & methods', 'सूत्र और विधियाँ')}
            </h2>
            <div className="flex gap-1" role="group" aria-label={t('Filter methods', 'विधियाँ छाँटें')}>
              {(['all', 'climate', 'space'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip !py-1 text-[0.7rem] ${group === g ? 'chip-active' : ''}`}
                  aria-pressed={group === g}
                  onClick={() => setGroup(g)}
                >
                  {g === 'all' ? t('All', 'सभी') : g === 'climate' ? t('Climate', 'जलवायु') : t('Space', 'अंतरिक्ष')}
                </button>
              ))}
            </div>
          </div>
          {methods.length === 0 ? (
            <p className="surface-soft p-4 text-sm text-ink-soft">
              {t('No method matches that search. Try a shorter word or clear the filter.', 'उस खोज से कोई विधि मेल नहीं खाती। छोटा शब्द आज़माइए या फ़िल्टर हटाइए।')}
            </p>
          ) : (
            <div className="grid gap-2.5 lg:grid-cols-2">
              {methods.map((m) => {
                const open = openMethod === m.id;
                return (
                  <div
                    key={m.id}
                    className={`min-w-0 overflow-hidden rounded-xl border transition-colors ${open ? 'border-accent/40 bg-surface' : 'border-line/55 bg-surface-2/50'}`}
                  >
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                      aria-expanded={open}
                      onClick={() => setOpenMethod(open ? null : m.id)}
                    >
                      <span className="min-w-0">
                        <span className="block text-[0.8rem] font-semibold leading-snug text-ink">{t(m.title, m.titleHi)}</span>
                        {m.id === 'earth-sized' ? (
                          <span className="mono mt-0.5 block text-[0.66rem] text-accent-strong">0.8 ≤ R / R⊕ ≤ 1.4</span>
                        ) : null}
                      </span>
                      <span className="mono shrink-0 text-[0.62rem] text-ink-soft">{open ? '−' : '+'}</span>
                    </button>
                    {open ? (
                      <div className="border-t border-line/50 px-3.5 pb-3.5 pt-2.5">
                        <p className="text-xs leading-relaxed text-ink-soft">{language === 'hi' ? m.summaryHi : m.summary}</p>
                        <Formula>{m.formula}</Formula>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3 · Worked examples */}
        <section className="grid gap-3 lg:grid-cols-2" aria-label={t('Worked examples', 'हल किए उदाहरण')}>
          <div className="card min-w-0 p-0">
            <AnomalyWorkedExample />
          </div>
          <div className="card min-w-0 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Sigma size={15} className="text-accent-2" aria-hidden="true" />
              {t('Worked example — Earth-sized is a size label, not a habitability test', 'हल किया उदाहरण — पृथ्वी-आकार आकार का लेबल है, निवास-योग्यता परीक्षण नहीं')}
            </h3>
            {earthSizedShare ? (
              <>
                <ol className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-ink">
                  <li>
                    <span className="mono text-accent-strong">1.</span>{' '}
                    {t(
                      `Planets with a reported positive radius: ${formatCount(earthSizedShare.withRadius)} of ${formatCount(exoplanets?.planets.length ?? 0)}`,
                      `धनात्मक त्रिज्या वाले ग्रह: ${formatCount(earthSizedShare.withRadius)} / ${formatCount(exoplanets?.planets.length ?? 0)}`,
                    )}
                  </li>
                  <li>
                    <span className="mono text-accent-strong">2.</span>{' '}
                    {t(
                      `Apply 0.8 ≤ R/R⊕ ≤ 1.4: ${formatCount(earthSizedShare.earthSized)} planets are Earth-sized under this working definition`,
                      `0.8 ≤ R/R⊕ ≤ 1.4 लागू कीजिए: इस कार्य-परिभाषा से ${formatCount(earthSizedShare.earthSized)} ग्रह पृथ्वी-आकार हैं`,
                    )}
                  </li>
                  <li>
                    <span className="mono text-accent-strong">3.</span>{' '}
                    {t(
                      `Of those, ${formatCount(earthSizedShare.withEq)} also have a reported equilibrium-temperature estimate — a radius alone never shows surface conditions.`,
                      `इनमें से ${formatCount(earthSizedShare.withEq)} का संतुलन-तापमान अनुमान भी उपलब्ध है — अकेली त्रिज्या सतह की स्थिति नहीं दिखाती।`,
                    )}
                  </li>
                </ol>
                <Link to="/evidence?q=space-earth-sized" className="btn btn-secondary btn-sm mt-3">
                  {t('Run the Earth-sized investigation', 'पृथ्वी-आकार जाँच चलाइए')} →
                </Link>
              </>
            ) : (
              <p className="mt-2.5 text-xs text-ink-soft">{t('Loading exoplanet snapshot…', 'बाह्यग्रह स्नैपशॉट लोड हो रहा है…')}</p>
            )}
          </div>
        </section>

        {/* 4 · Thresholds */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="methods-thresholds">
          <h2 id="methods-thresholds" className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
            <Scale size={17} className="text-accent" aria-hidden="true" />
            {t('Classification thresholds for the six guided questions', 'छह निर्देशित प्रश्नों की वर्गीकरण सीमाएँ')}
          </h2>
          <p className="mb-3 text-xs leading-relaxed text-ink-soft">
            {t(
              'Transparent conventions chosen for education — not laws of nature or official statistical standards. “Supported” means “supported by the selected evidence in this dataset”, never “proven”.',
              'शिक्षा के लिए चुनी पारदर्शी परंपराएँ — प्रकृति के नियम या आधिकारिक मानक नहीं। “समर्थित” का अर्थ “इस डेटासेट के चयनित साक्ष्यों से समर्थित” है, “सिद्ध” कभी नहीं।',
            )}
          </p>
          <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Thresholds table (scrollable)', 'सीमाएँ तालिका (स्क्रॉल करने योग्य)')}>
            <table className="table-sci">
              <thead className="bg-surface-2">
                <tr>
                  <th scope="col">{t('Guided question', 'निर्देशित प्रश्न')}</th>
                  <th scope="col">{t('Insufficient data', 'अपर्याप्त डेटा')}</th>
                  <th scope="col">{t('Not supported', 'समर्थित नहीं')}</th>
                  <th scope="col">{t('Supported', 'समर्थित')}</th>
                  <th scope="col">{t('Otherwise', 'अन्यथा')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('Temperature trend', 'तापमान प्रवृत्ति')}</th>
                  <td>{t('< 15 complete years', '< 15 पूर्ण वर्ष')}</td>
                  <td>{t('|total fitted change| < 0.2 °C', '|कुल समायोजित परिवर्तन| < 0.2 °C')}</td>
                  <td>{t('95% CI of the slope excludes 0', 'ढलान का 95% CI शून्य को नहीं छूता')}</td>
                  <td>{t('partially supported', 'आंशिक रूप से समर्थित')}</td>
                </tr>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('Rainfall city comparison', 'वर्षा शहर तुलना')}</th>
                  <td>{t('< 5 complete years for either city', 'किसी भी शहर में < 5 पूर्ण वर्ष')}</td>
                  <td>{t('not used', 'लागू नहीं')}</td>
                  <td>{t('difference ≥ 5% of the drier city’s mean, ≥ 5 shared complete years, and the wetter city wins ≥ 60% of shared years', 'अंतर शुष्क शहर के औसत का ≥ 5%, ≥ 5 साझा पूर्ण वर्ष, और अधिक गीला शहर ≥ 60% साझा वर्षों में आगे')}</td>
                  <td>{t('partially supported (difference < 5% or < 60% of shared years)', 'आंशिक रूप से समर्थित (अंतर < 5% या साझा वर्ष < 60%)')}</td>
                </tr>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('Baseline anomaly', 'आधार विसंगति')}</th>
                  <td>{t('< 10 complete baseline years or < 5 complete recent years', 'आधार में < 10 या हाल में < 5 पूर्ण वर्ष')}</td>
                  <td>{t('|anomaly| < 0.15 °C', '|विसंगति| < 0.15 °C')}</td>
                  <td>{t('|anomaly| ≥ 0.3 °C and ≥ 70% of recent years on the same side of the baseline', '|विसंगति| ≥ 0.3 °C और हाल के ≥ 70% वर्ष आधार की उसी ओर')}</td>
                  <td>{t('partially supported (0.15–0.3 °C or < 70% consistency)', 'आंशिक रूप से समर्थित (0.15–0.3 °C या < 70% एकरूपता)')}</td>
                </tr>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('Earth-sized ⇒ Earth-like?', 'पृथ्वी-आकार ⇒ पृथ्वी-जैसा?')}</th>
                  <td>{t('no Earth-sized planets with reported radius', 'बताई गई त्रिज्या वाला कोई पृथ्वी-आकार ग्रह नहीं')}</td>
                  <td>{t('≥ 1 Earth-sized planet (0.8–1.4 R⊕) has an equilibrium-temperature estimate — the claim “Earth-sized planets are necessarily Earth-like” is rejected', '≥ 1 पृथ्वी-आकार ग्रह (0.8–1.4 R⊕) का संतुलन तापमान अनुमान है — दावा “पृथ्वी-आकार ग्रह अनिवार्यतः पृथ्वी-जैसे हैं” अस्वीकृत')}</td>
                  <td>{t('not assigned for this question', 'इस प्रश्न के लिए निर्धारित नहीं')}</td>
                  <td>{t('insufficient data', 'अपर्याप्त डेटा')}</td>
                </tr>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('TRAPPIST-1 differences', 'TRAPPIST-1 अंतर')}</th>
                  <td>{t('TRAPPIST-1 planets not found with the needed values', 'आवश्यक मानों वाले TRAPPIST-1 ग्रह नहीं मिले')}</td>
                  <td>{t('not used', 'लागू नहीं')}</td>
                  <td>{t('planets exist and orbital period + equilibrium temperature are available, showing a clear spread', 'ग्रह मौजूद हैं और परिक्रमा काल + संतुलन तापमान उपलब्ध हैं, स्पष्ट अंतर दिखता है')}</td>
                  <td>{t('partially supported when key values are missing', 'मुख्य मान अनुपलब्ध हों तो आंशिक रूप से समर्थित')}</td>
                </tr>
                <tr>
                  <th scope="row" className="min-w-[10rem] text-left font-semibold">{t('Shorter-period planets', 'कम-परिक्रमा-काल ग्रह')}</th>
                  <td>{t('no selected planet has a reported period', 'किसी चयनित ग्रह का काल उपलब्ध नहीं')}</td>
                  <td>{t('not assigned for this question', 'इस प्रश्न के लिए निर्धारित नहीं')}</td>
                  <td>{t('every selected planet has a period and at least one is shorter than Earth’s 365.256 days', 'हर चयनित ग्रह का काल उपलब्ध है और कम से कम एक पृथ्वी के 365.256 दिनों से कम है')}</td>
                  <td>{t('partially supported when any selected planet is missing a period', 'कोई चयनित ग्रह बिना काल हो तो आंशिक रूप से समर्थित')}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[0.7rem] leading-relaxed text-ink-soft">
            {t(
              'Rule order and exact wording are also available in the How-computed panel of each Evidence Engine result.',
              'नियम क्रम और सटीक शब्दावली हर साक्ष्य परिणाम के “यह कैसे निकाला गया” पैनल में भी उपलब्ध है।',
            )}
          </p>
        </section>

        {/* 5 · Limitations */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="methods-limits">
          <h2 id="methods-limits" className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
            <ShieldAlert size={17} className="text-warn" aria-hidden="true" />
            {t('Limitations and what ASTRION does not claim', 'सीमाएँ और ASTRION क्या दावा नहीं करता')}
          </h2>
          <div className="grid gap-2 lg:grid-cols-2">
            {LIMIT_LIST.map((limit) => (
              <details key={limit.en} className="group rounded-xl border border-line/55 bg-surface-2/50 px-3.5 py-2.5">
                <summary className="cursor-pointer list-none text-[0.8rem] font-semibold text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-2">
                    {t(limit.en, limit.hi)}
                    <span className="mono text-[0.66rem] text-ink-soft transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </span>
                </summary>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{t(limit.body, limit.bodyHi)}</p>
              </details>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/evidence" className="btn btn-primary btn-sm">
              <FlaskConical size={14} aria-hidden="true" />
              {t('See the methods applied', 'विधियाँ लागू देखिए')}
            </Link>
            <Link to="/datasets" className="btn btn-secondary btn-sm">{t('Dataset details', 'डेटासेट विवरण')}</Link>
            <Link to="/learn" className="btn btn-secondary btn-sm">{t('Glossary', 'शब्दावली')}</Link>
          </div>
        </section>

        {/* 6 · Visual assets and optional live services */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="methods-assets">
          <h2 id="methods-assets" className="mb-1 flex items-center gap-2 text-base font-bold text-ink">
            <ImageIcon size={17} className="text-accent-2" aria-hidden="true" />
            {t('Visual assets and optional live services', 'दृश्य सामग्री और वैकल्पिक लाइव सेवाएँ')}
          </h2>
          <p className="mb-3 text-xs leading-relaxed text-ink-soft">
            {t(
              'Illustrative imagery, current weather and the ISS tracker never enter a calculation, chart, finding or classification.',
              'उदाहरणात्मक चित्र, वर्तमान मौसम और ISS ट्रैकर किसी गणना, चार्ट, निष्कर्ष या वर्गीकरण में कभी प्रवेश नहीं करते।',
            )}
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="surface-soft p-3.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ImageIcon size={15} className="text-accent" aria-hidden="true" />
                {t('Bundled imagery', 'बंडल चित्र')}
              </h3>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-ink-soft">
                <li>
                  <strong className="text-ink">NASA Blue Marble</strong> — {t('equirectangular ShadedRelief + Bathymetry texture from NASA EOSDIS GIBS, rendered on the interactive globe as an illustration. City markers come from climate snapshot coordinates, not from the image.', 'NASA EOSDIS GIBS से इक्विरेक्टैंगुलर ShadedRelief + Bathymetry बनावट, इंटरैक्टिव ग्लोब पर उदाहरण के रूप में। शहर चिह्न जलवायु स्नैपशॉट के निर्देशांक से हैं, चित्र से नहीं।')}
                </li>
                <li>
                  <strong className="text-ink">NASA Earth at Night (Black Marble)</strong> — {t('equirectangular night-lights texture from NASA Earth Observatory / Scientific Visualization Studio, used only on the night side of the globe as an illustration. The optional “Day / night” button approximates the sun position from NOAA solar equations; it is illustrative and never an input to any calculation.', 'NASA Earth Observatory / Scientific Visualization Studio से इक्विरेक्टैंगुलर रात्रि-प्रकाश बनावट, ग्लोब के रात वाले भाग पर केवल उदाहरण के रूप में। वैकल्पिक “दिन / रात” बटन NOAA सौर समीकरणों से सूर्य की स्थिति का अनुमान लगाता है; यह उदाहरणात्मक है और किसी गणना में इनपुट नहीं है।')}
                </li>
                <li>
                  <strong className="text-ink">JWST “Cosmic Cliffs” (NGC 3324)</strong> — {t('decorative scene background on the landing and Space Lab pages; credit NASA, ESA, CSA, STScI.', 'लैंडिंग और स्पेस लैब पृष्ठों की सजावटी पृष्ठभूमि; श्रेय NASA, ESA, CSA, STScI।')}
                </li>
                <li>
                  {t('Planet spheres in the Space Lab and Compare Studio are procedural artistic impressions generated in the browser, not photographs or archive images.', 'स्पेस लैब और तुलना स्टूडियो के ग्रह ब्राउज़र में बने प्रक्रियात्मक कलात्मक चित्रण हैं, फ़ोटो या आर्काइव चित्र नहीं।')}
                </li>
              </ul>
              <p className="mt-2.5 text-[0.68rem] leading-relaxed text-ink-soft">
                {t(
                  'Provenance — source URLs, creators, rights, retrieval date and modifications — is stored in public/assets/ATTRIBUTION.json and docs/ASSET_CREDITS.md. No NASA, ESA, CSA, STScI, Open-Meteo or ECMWF logo is used, and none of these organisations endorses ASTRION.',
                  'स्रोत विवरण — स्रोत URL, निर्माता, अधिकार, प्राप्ति तिथि और संशोधन — public/assets/ATTRIBUTION.json और docs/ASSET_CREDITS.md में है। NASA, ESA, CSA, STScI, Open-Meteo या ECMWF का कोई लोगो उपयोग नहीं होता, और इनमें से कोई संस्था ASTRION का समर्थन नहीं करती।',
                )}
              </p>
            </div>
            <div className="surface-soft p-3.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Radio size={15} className="text-accent" aria-hidden="true" />
                {t('Optional live lookups (never evidence)', 'वैकल्पिक लाइव जाँच (साक्ष्य नहीं)')}
              </h3>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-ink-soft">
                <li>
                  <strong className="text-ink">{t('Current weather', 'वर्तमान मौसम')}</strong> — {t('Open-Meteo Forecast API, refreshed at most every 10 minutes while visible. Values are model-derived, not sensor observations, and are never used as evidence of climate change.', 'Open-Meteo पूर्वानुमान API, दिखने के दौरान अधिकतम हर 10 मिनट में ताज़ा। मान मॉडल-आधारित हैं, सेंसर प्रेक्षण नहीं, और जलवायु परिवर्तन के साक्ष्य के रूप में कभी उपयोग नहीं होते।')}
                </li>
                <li>
                  <strong className="text-ink">{t('ISS tracker', 'ISS ट्रैकर')}</strong> — {t('off by default; when enabled, reads https://api.wheretheiss.at/v1/satellites/25544 every 30 seconds while visible. wheretheiss.at is an independent community service, not NASA. Values are shown verbatim, and the returned coordinates also place a labelled marker on the Landing globe without interpolation.', 'डिफ़ॉल्ट रूप से बंद; चालू करने पर दिखने के दौरान हर 30 सेकंड में https://api.wheretheiss.at/v1/satellites/25544 पढ़ता है। wheretheiss.at एक स्वतंत्र सामुदायिक सेवा है, NASA नहीं। मान जैसे हैं वैसे दिखाए जाते हैं, और लौटे निर्देशांक बिना अनुमान के लैंडिंग ग्लोब पर एक नामांकित चिह्न भी बनाते हैं।')}
                </li>
                <li>
                  {t('Every live panel has loading, error, offline and stale-snapshot states. If a request fails, the bundled 1991–2025 records and all reasoning results keep working.', 'हर लाइव पैनल में लोडिंग, त्रुटि, ऑफ़लाइन और पुराने स्नैपशॉट की स्थितियाँ हैं। अनुरोध विफल होने पर बंडल 1991–2025 रिकॉर्ड और सभी तर्क परिणाम काम करते रहते हैं।')}
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
