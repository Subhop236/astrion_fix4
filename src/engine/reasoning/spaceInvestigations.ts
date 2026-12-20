/**
 * Exoplanet investigations for the Scientific Reasoning Engine.
 * All numbers are computed from the bundled NASA Exoplanet Archive snapshot.
 * Missing values remain null and are reported as missing — never invented.
 */
import type {
  Classification,
  EvidenceChartSpec,
  EvidenceFinding,
  EvidenceResult,
  Exoplanet,
  ExoplanetDataset,
  ExplanationLevel,
  Language,
} from '../../types';
import { formatNumber } from '../../utils/format';
import {
  EARTH_PERIOD_DAYS,
  EARTH_SIZED_RANGE,
  classifyMassProvenance,
  earthSizedPlanets,
  eqTempHistogram,
  getPlanet,
  getTrappistPlanets,
} from '../space/exoplanets';
import { median, minMax } from '../statistics/core';
import {
  explainEarthSized,
  explainShorterPeriod,
  explainTrappist,
} from '../explanations/space';
import { exoplanetCitations, loc } from './shared';

const f0 = (v: number | null | undefined) => formatNumber(v, 0);
const f1 = (v: number | null | undefined) => formatNumber(v, 1);
const f2 = (v: number | null | undefined) => formatNumber(v, 2);

/** Curated default subset for the "shorter period than Earth" investigation. */
export const DEFAULT_PERIOD_SELECTION = [
  'TRAPPIST-1 e',
  'Proxima Cen b',
  'Kepler-442 b',
  'Kepler-452 b',
  '55 Cnc d',
];

function spaceDatasetName(lang: Language): string {
  return loc(
    'NASA Exoplanet Archive — Planetary Systems Composite Parameters (PSCompPars) snapshot',
    'NASA Exoplanet Archive — Planetary Systems Composite Parameters (PSCompPars) स्नैपशॉट',
    lang,
  );
}

function spaceDatasetDescription(lang: Language, dataset: ExoplanetDataset): string {
  return loc(
    `Confirmed exoplanets with radius, mass, orbital period, distance, incident stellar flux, equilibrium temperature and host-star temperature (${dataset.planets.length.toLocaleString('en-IN')} planets). Missing values are kept as null.`,
    `त्रिज्या, द्रव्यमान, परिक्रमा काल, दूरी, तारकीय फ्लक्स, संतुलन तापमान और host-star तापमान वाले पुष्ट बाह्यग्रह (${dataset.planets.length.toLocaleString('en-IN')} ग्रह)। अनुपलब्ध मान null रखे गए हैं।`,
    lang,
  );
}

/* ===================== 4. Are Earth-sized planets Earth-like? ============= */

export function runEarthSized(dataset: ExoplanetDataset, lang: Language, level: ExplanationLevel): EvidenceResult {
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const planets = dataset.planets;
  const withRadius = planets.filter((p) => p.radius !== null);
  const earthSized = earthSizedPlanets(planets);
  const nEarth = earthSized.length;
  const withMass = earthSized.filter((p) => p.mass !== null);
  const massEstimated = withMass.filter((p) => p.massProvenance === 'M-R relationship').length;
  const withEq = earthSized.filter((p) => p.eqTemp !== null);
  const eqValues = withEq.map((p) => p.eqTemp as number);
  const eqStats = minMax(eqValues);
  const medianEq = median(eqValues);
  const inRange = eqValues.filter((v) => v >= 200 && v <= 350).length;
  const pctInRange = eqValues.length > 0 ? (inRange / eqValues.length) * 100 : null;
  const starStats = minMax(earthSized.map((p) => p.stellarTemp));
  const classification: Classification = nEarth > 0 && withEq.length > 0 ? 'not_supported' : 'insufficient_data';

  const explanation = explainEarthSized(
    {
      totalPlanets: planets.length,
      totalWithRadius: withRadius.length,
      nEarth,
      withMass: withMass.length,
      massEstimated,
      withEqTemp: withEq.length,
      missingEqTemp: nEarth - withEq.length,
      medianEqTemp: medianEq,
      minEqTemp: eqStats?.min ?? null,
      maxEqTemp: eqStats?.max ?? null,
      inRangeCount: inRange,
      pctInRange,
      earthEqTemp: dataset.earthReference.eqTemp,
      classification,
    },
    level,
    lang,
  );

  const findings: EvidenceFinding[] = [
    {
      label: L('Earth-sized planets analysed', 'विश्लेषित पृथ्वी-आकार के ग्रह'),
      value: `${nEarth}`,
      hint: L(
        `radius ${EARTH_SIZED_RANGE.min}–${EARTH_SIZED_RANGE.max} R⊕ among ${withRadius.length.toLocaleString('en-IN')} with a radius`,
        `${withRadius.length.toLocaleString('en-IN')} में से जिनकी त्रिज्या है, उनमें ${EARTH_SIZED_RANGE.min}–${EARTH_SIZED_RANGE.max} R⊕`,
      ),
    },
    {
      label: L('Share of all planets in the snapshot', 'स्नैपशॉट के सभी ग्रहों में हिस्सा'),
      value: `${f1((nEarth / planets.length) * 100)}%`,
      hint: L(
        `${planets.length.toLocaleString('en-IN')} planets in the catalogue`,
        `कैटलॉग में ${planets.length.toLocaleString('en-IN')} ग्रह`,
      ),
    },
    {
      label: L('Equilibrium temperature range', 'संतुलन तापमान परास'),
      value: eqStats ? `${f0(eqStats.min)}–${f0(eqStats.max)} K` : '—',
      hint: eqStats
        ? L(
            `median ${f0(medianEq)} K · ${withEq.length} planets with estimates`,
            `माध्यिका ${f0(medianEq)} K · ${withEq.length} ग्रहों के अनुमान`,
          )
        : undefined,
    },
    {
      label: L('Equilibrium temperature 200–350 K', 'संतुलन तापमान 200–350 K'),
      value: withEq.length > 0 ? `${inRange} of ${withEq.length}` : '—',
      hint: pctInRange !== null ? `${f1(pctInRange)}%` : undefined,
    },
    {
      label: L('Mass estimated from M–R relationship', 'द्रव्यमान–त्रिज्या संबंध से अनुमानित द्रव्यमान'),
      value: withMass.length > 0 ? `${massEstimated} of ${withMass.length}` : '—',
      hint: withMass.length > 0 ? `${f1((massEstimated / withMass.length) * 100)}%` : undefined,
    },
    {
      label: L('Host-star effective temperature', 'होस्ट तारे का प्रभावी तापमान'),
      value: starStats ? `${f0(starStats.min)}–${f0(starStats.max)} K` : '—',
      hint: L(
        `Earth's Sun: ${f0(dataset.earthReference.stellarTemp)} K (reference)`,
        `पृथ्वी का सूर्य: ${f0(dataset.earthReference.stellarTemp)} K (संदर्भ)`,
      ),
    },
    {
      label: L('Earth blackbody reference', 'पृथ्वी का ब्लैकबॉडी संदर्भ'),
      value: `${dataset.earthReference.eqTemp} K`,
      hint: L('reference constant, not a habitability boundary', 'संदर्भ स्थिरांक, निवास-योग्यता की सीमा नहीं'),
    },
  ];

  const exampleNames = [
    'GJ 3323 c',
    "Teegarden's Star d",
    'Kepler-186 f',
    'TRAPPIST-1 e',
    'Proxima Cen b',
    'KOI-55 c',
    'Kepler-1547 b',
    'Kepler-770 c',
  ];
  const evidenceRows: string[][] = [];
  const used = new Set<string>();
  for (const name of exampleNames) {
    const p = getPlanet(planets, name);
    if (!p || used.has(p.name)) continue;
    used.add(p.name);
    evidenceRows.push([p.name, f2(p.radius), f1(p.eqTemp), f2(p.insolation), f0(p.stellarTemp)]);
  }
  // Append the Earth reference row clearly labelled as a reference, not an archive row.
  evidenceRows.push([
    L('Earth (reference)', 'पृथ्वी (संदर्भ)'),
    f2(dataset.earthReference.radius),
    f1(dataset.earthReference.eqTemp),
    f2(dataset.earthReference.insolation),
    f0(dataset.earthReference.stellarTemp),
  ]);

  const minTemp = eqStats ? f0(eqStats.min) : '—';
  const maxTemp = eqStats ? f0(eqStats.max) : '—';
  const medianTemp = f0(medianEq);
  let conclusion: string;
  if (classification === 'insufficient_data') {
    conclusion = L(
      'Insufficient data: the snapshot does not contain enough Earth-sized planets with temperature estimates to evaluate this claim.',
      'अपर्याप्त डेटा: स्नैपशॉट में इस दावे के मूल्यांकन के लिए पर्याप्त पृथ्वी-आकार के ग्रह और तापमान अनुमान नहीं हैं।',
    );
  } else {
    conclusion = L(
      `Not supported by the selected evidence: among ${nEarth} Earth-sized planets (${EARTH_SIZED_RANGE.min}–${EARTH_SIZED_RANGE.max} R⊕), equilibrium temperatures range from ${minTemp} K to ${maxTemp} K (median ${medianTemp} K) for the ${withEq.length} with estimates; only ${inRange} fall between 200 K and 350 K, and ${massEstimated} of ${withMass.length} masses are estimated from a mass–radius relationship. Radius alone does not establish that a planet is Earth-like.`,
      `चयनित साक्ष्यों द्वारा समर्थित नहीं: ${nEarth} पृथ्वी-आकार के ग्रहों (${EARTH_SIZED_RANGE.min}–${EARTH_SIZED_RANGE.max} R⊕) में, जिन ${withEq.length} के संतुलन तापमान अनुमान हैं, वे ${minTemp} K से ${maxTemp} K तक हैं (माध्यिका ${medianTemp} K); उनमें से केवल ${inRange} 200 K से 350 K के बीच हैं, और ${withMass.length} में से ${massEstimated} द्रव्यमान द्रव्यमान–त्रिज्या संबंध से अनुमानित हैं। केवल त्रिज्या से यह सिद्ध नहीं होता कि कोई ग्रह पृथ्वी जैसा है।`,
    );
  }

  const chart: EvidenceChartSpec = {
    kind: 'earth-sized-temps',
    bins: eqTempHistogram(earthSized).map((b) => ({ label: b.label, from: b.from, to: b.to, count: b.count })),
    earthEqTemp: dataset.earthReference.eqTemp,
    median: medianEq,
    n: withEq.length,
  };

  return {
    id: 'space-earth-sized',
    kind: 'space',
    question: L(
      'Are Earth-sized exoplanets necessarily Earth-like?',
      'क्या पृथ्वी के आकार के बाह्यग्रह अनिवार्य रूप से पृथ्वी जैसे होते हैं?',
    ),
    datasetName: spaceDatasetName(lang),
    datasetDescription: spaceDatasetDescription(lang, dataset),
    periodLabel: L('Full archive snapshot; working definition 0.8–1.4 R⊕', 'पूरा आर्काइव स्नैपशॉट; कार्य-परिभाषा 0.8–1.4 R⊕'),
    findings,
    evidenceColumns: [
      L('Planet', 'ग्रह'),
      L('Radius (R⊕)', 'त्रिज्या (R⊕)'),
      L('Equilibrium temp (K)', 'संतुलन तापमान (K)'),
      L('Incident flux (S⊕)', 'आपतित फ्लक्स (S⊕)'),
      L('Host-star temp (K)', 'होस्ट तारे का तापमान (K)'),
    ],
    evidenceRows,
    explanation,
    missingInformation: [
      L(
        `Equilibrium temperature is not reported for ${nEarth - withEq.length} of the ${nEarth} Earth-sized planets; those planets are excluded from the temperature summary.`,
        `${nEarth} पृथ्वी-आकार के ग्रहों में से ${nEarth - withEq.length} का संतुलन तापमान उपलब्ध नहीं है; वे तापमान सारांश से बाहर हैं।`,
      ),
      L(
        'Atmosphere, surface pressure, composition, magnetic field and the presence of liquid water are not part of this dataset.',
        'वायुमंडल, सतह का दबाव, संरचना, चुंबकीय क्षेत्र और तरल जल की उपस्थिति इस डेटासेट का हिस्सा नहीं हैं।',
      ),
      L(
        `Mass is reported for ${withMass.length} Earth-sized planets, but ${massEstimated} of those masses are estimated from a mass–radius relationship rather than measured directly.`,
        `${withMass.length} पृथ्वी-आकार के ग्रहों का द्रव्यमान उपलब्ध है, लेकिन उनमें से ${massEstimated} द्रव्यमान द्रव्यमान–त्रिज्या संबंध से अनुमानित हैं, सीधे मापे नहीं गए।`,
      ),
      L(
        `Radius is not reported for ${planets.length - withRadius.length} planets in the snapshot.`,
        `स्नैपशॉट में ${planets.length - withRadius.length} ग्रहों की त्रिज्या उपलब्ध नहीं है।`,
      ),
    ],
    limitations: [
      L(
        '"Earth-sized" here means radius 0.8–1.4 R⊕ — an ASTRION working definition, not an official category.',
        'यहाँ "पृथ्वी-आकार" का अर्थ त्रिज्या 0.8–1.4 R⊕ है — यह ASTRION की कार्य-परिभाषा है, कोई आधिकारिक श्रेणी नहीं।',
      ),
      L(
        'Equilibrium temperature is a blackbody estimate that ignores an atmosphere and reflectivity; it is not a surface temperature or a habitability measure.',
        'संतुलन तापमान एक ब्लैकबॉडी अनुमान है जो वायुमंडल और परावर्तन को छोड़ देता है; यह सतह का तापमान या निवास-योग्यता का माप नहीं है।',
      ),
      L(
        'Archive values carry measurement uncertainties that this summary does not propagate.',
        'आर्काइव मानों में माप अनिश्चितताएँ हैं जिन्हें यह सारांश आगे नहीं बढ़ाता।',
      ),
      L(
        'ASTRION does not claim that any exoplanet is habitable or that Earth-sized planets cannot support life; the evidence shows only that size alone is insufficient to establish an Earth-like world.',
        'ASTRION यह दावा नहीं करता कि कोई बाह्यग्रह निवास-योग्य है या पृथ्वी-आकार के ग्रहों पर जीवन संभव नहीं; साक्ष्य केवल यह दिखाते हैं कि केवल आकार पृथ्वी-जैसी दुनिया सिद्ध करने के लिए पर्याप्त नहीं है।',
      ),
      L(
        'The catalogue is an evolving compilation with detection biases toward large planets close to their stars.',
        'कैटलॉग एक बढ़ता संग्रह है जिसमें अपने तारों के करीब के बड़े ग्रहों की खोज का पक्षपात है।',
      ),
    ],
    conclusion: { classification, statement: conclusion },
    sources: exoplanetCitations(dataset, lang),
    chart,
  };
}

/* ====================== 5. TRAPPIST-1 differences ======================== */

export function runTrappistDifferences(
  dataset: ExoplanetDataset,
  lang: Language,
  level: ExplanationLevel,
): EvidenceResult {
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const trappist = getTrappistPlanets(dataset.planets);
  const n = trappist.length;

  const values = (key: 'radius' | 'mass' | 'period' | 'insolation' | 'eqTemp'): number[] =>
    trappist.map((p) => p[key]).filter((v): v is number => v !== null);

  const radiusStats = minMax(values('radius'));
  const massStats = minMax(values('mass'));
  const periodStats = minMax(values('period'));
  const insolStats = minMax(values('insolation'));
  const eqStats = minMax(values('eqTemp'));

  const eqPlanets = trappist.filter((p) => p.eqTemp !== null);
  const hottest = eqPlanets.length > 0 ? eqPlanets.reduce((a, b) => ((a.eqTemp ?? 0) >= (b.eqTemp ?? 0) ? a : b)) : null;
  const coolest = eqPlanets.length > 0 ? eqPlanets.reduce((a, b) => ((a.eqTemp ?? 0) <= (b.eqTemp ?? 0) ? a : b)) : null;

  let missingCount = 0;
  for (const p of trappist) {
    for (const key of ['radius', 'mass', 'period', 'insolation', 'eqTemp'] as const) {
      if (p[key] === null) missingCount += 1;
    }
  }

  const classification: Classification = n === 0 || periodStats === null || eqStats === null ? 'insufficient_data' : 'supported';

  const explanation = explainTrappist(
    {
      planets: trappist.map((p) => ({
        name: p.name,
        radius: p.radius,
        mass: p.mass,
        period: p.period,
        insolation: p.insolation,
        eqTemp: p.eqTemp,
      })),
      n,
      radiusMin: radiusStats?.min ?? null,
      radiusMax: radiusStats?.max ?? null,
      massMin: massStats?.min ?? null,
      massMax: massStats?.max ?? null,
      periodMin: periodStats?.min ?? null,
      periodMax: periodStats?.max ?? null,
      insolMin: insolStats?.min ?? null,
      insolMax: insolStats?.max ?? null,
      eqTempMin: eqStats?.min ?? null,
      eqTempMax: eqStats?.max ?? null,
      hottestName: hottest?.name ?? null,
      coolestName: coolest?.name ?? null,
      earthPeriod: EARTH_PERIOD_DAYS,
      earthEqTemp: dataset.earthReference.eqTemp,
      classification,
    },
    level,
    lang,
  );

  const ratio = insolStats && insolStats.min > 0 ? insolStats.max / insolStats.min : null;

  const findings: EvidenceFinding[] = [
    {
      label: L('Planets in TRAPPIST-1 (archive)', 'TRAPPIST-1 में ग्रह (आर्काइव)'),
      value: `${n}`,
      hint: L('all entries with host star TRAPPIST-1', 'host star TRAPPIST-1 वाली सभी प्रविष्टियाँ'),
    },
    {
      label: L('Radius range', 'त्रिज्या परास'),
      value: radiusStats ? `${f2(radiusStats.min)}–${f2(radiusStats.max)} R⊕` : '—',
      hint: L('Earth = 1 R⊕', 'पृथ्वी = 1 R⊕'),
    },
    {
      label: L('Orbital period range', 'परिक्रमा काल परास'),
      value: periodStats ? `${f2(periodStats.min)}–${f2(periodStats.max)} days` : '—',
      hint: L(`Earth = ${f2(EARTH_PERIOD_DAYS)} days`, `पृथ्वी = ${f2(EARTH_PERIOD_DAYS)} दिन`),
    },
    {
      label: L('Incident stellar flux range', 'आपतित तारकीय फ्लक्स परास'),
      value: insolStats ? `${f2(insolStats.min)}–${f2(insolStats.max)} S⊕` : '—',
      hint: ratio !== null ? L(`outermost receives ~${f1(ratio)}× less than innermost`, `सबसे बाहरी को सबसे भीतरी से ~${f1(ratio)} गुना कम`) : undefined,
    },
    {
      label: L('Equilibrium temperature range', 'संतुलन तापमान परास'),
      value: eqStats ? `${f1(eqStats.min)}–${f1(eqStats.max)} K` : '—',
      hint: L(`Earth blackbody reference = ${dataset.earthReference.eqTemp} K`, `पृथ्वी ब्लैकबॉडी संदर्भ = ${dataset.earthReference.eqTemp} K`),
    },
    {
      label: L('Hottest planet', 'सबसे गर्म ग्रह'),
      value: hottest ? `${hottest.name} · ${f1(hottest.eqTemp)} K` : '—',
    },
    {
      label: L('Coolest planet', 'सबसे ठंडा ग्रह'),
      value: coolest ? `${coolest.name} · ${f1(coolest.eqTemp)} K` : '—',
    },
    {
      label: L('Missing values in selected fields', 'चयनित क्षेत्रों में अनुपलब्ध मान'),
      value: `${missingCount}`,
      hint: L('radius, mass, period, flux, equilibrium temperature', 'त्रिज्या, द्रव्यमान, काल, फ्लक्स, संतुलन तापमान'),
    },
  ];

  const evidenceRows = trappist.map((p) => [
    p.name,
    f2(p.radius),
    f2(p.mass),
    f2(p.period),
    f2(p.insolation),
    f1(p.eqTemp),
  ]);

  let conclusion: string;
  if (classification === 'insufficient_data' || !radiusStats || !periodStats || !insolStats || !eqStats) {
    conclusion = L(
      'Insufficient data: the TRAPPIST-1 planets are not available in the snapshot.',
      'अपर्याप्त डेटा: स्नैपशॉट में TRAPPIST-1 के ग्रह उपलब्ध नहीं हैं।',
    );
  } else {
    conclusion = L(
      `Supported by the selected evidence: the ${n} TRAPPIST-1 planets span radii of ${f2(radiusStats.min)}–${f2(radiusStats.max)} R⊕, orbital periods of ${f2(periodStats.min)}–${f2(periodStats.max)} days, incident stellar flux of ${f2(insolStats.min)}–${f2(insolStats.max)} S⊕ and equilibrium temperatures of ${f1(eqStats.min)}–${f1(eqStats.max)} K — substantial differences in orbital period, irradiation and temperature among planets of similarly small size.`,
      `चयनित साक्ष्यों से समर्थित: TRAPPIST-1 के ${n} ग्रहों की त्रिज्या ${f2(radiusStats.min)}–${f2(radiusStats.max)} R⊕, परिक्रमा काल ${f2(periodStats.min)}–${f2(periodStats.max)} दिन, आपतित तारकीय फ्लक्स ${f2(insolStats.min)}–${f2(insolStats.max)} S⊕ और संतुलन तापमान ${f1(eqStats.min)}–${f1(eqStats.max)} K है — समान रूप से छोटे आकार के ग्रहों के बीच परिक्रमा काल, विकिरण और तापमान में बड़े अंतर हैं।`,
    );
  }

  const chart: EvidenceChartSpec = {
    kind: 'trappist',
    planets: trappist.map((p) => ({
      name: p.name,
      radius: p.radius,
      eqTemp: p.eqTemp,
      insolation: p.insolation,
      period: p.period,
    })),
    earthEqTemp: dataset.earthReference.eqTemp,
  };

  return {
    id: 'space-trappist-differences',
    kind: 'space',
    question: L(
      'How do planets in the TRAPPIST-1 system differ?',
      'TRAPPIST-1 प्रणाली के ग्रह एक-दूसरे से कैसे भिन्न हैं?',
    ),
    datasetName: spaceDatasetName(lang),
    datasetDescription: spaceDatasetDescription(lang, dataset),
    periodLabel: L('All TRAPPIST-1 rows in the archive snapshot', 'आर्काइव स्नैपशॉट की सभी TRAPPIST-1 प्रविष्टियाँ'),
    findings,
    evidenceColumns: [
      L('Planet', 'ग्रह'),
      L('Radius (R⊕)', 'त्रिज्या (R⊕)'),
      L('Mass (M⊕)', 'द्रव्यमान (M⊕)'),
      L('Period (days)', 'परिक्रमा काल (दिन)'),
      L('Incident flux (S⊕)', 'आपतित फ्लक्स (S⊕)'),
      L('Equilibrium temp (K)', 'संतुलन तापमान (K)'),
    ],
    evidenceRows,
    explanation,
    missingInformation: [
      missingCount === 0
        ? L(
            'All TRAPPIST-1 planets in this snapshot have reported radius, mass, orbital period, incident stellar flux and equilibrium temperature.',
            'इस स्नैपशॉट में TRAPPIST-1 के सभी ग्रहों की त्रिज्या, द्रव्यमान, परिक्रमा काल, आपतित तारकीय फ्लक्स और संतुलन तापमान उपलब्ध हैं।',
          )
        : L(
            `${missingCount} measurement${missingCount === 1 ? '' : 's'} are missing across the TRAPPIST-1 planets.`,
            `TRAPPIST-1 के ग्रहों में ${missingCount} माप अनुपलब्ध हैं।`,
          ),
      L(
        'Atmospheric composition, surface conditions, albedo and magnetic fields are not part of this dataset.',
        'वायुमंडलीय संरचना, सतह की स्थितियाँ, परावर्तन और चुंबकीय क्षेत्र इस डेटासेट का हिस्सा नहीं हैं।',
      ),
    ],
    limitations: [
      L(
        'Values are composite archive entries assembled from different studies and estimation methods; uncertainties are not propagated in this comparison.',
        'मान विभिन्न अध्ययनों और अनुमान विधियों से बनी समग्र आर्काइव प्रविष्टियाँ हैं; इस तुलना में अनिश्चितताएँ नहीं जोड़ी गई हैं।',
      ),
      L(
        'Equilibrium temperature is a blackbody estimate; it does not measure actual surface conditions.',
        'संतुलन तापमान एक ब्लैकबॉडी अनुमान है; यह वास्तविक सतह की स्थितियों को नहीं मापता।',
      ),
      L(
        'The orbital illustration is schematic: orbit spacing uses the relative orbital periods and assumes circular orbits; it is not to scale with the star or planet sizes.',
        'परिक्रमा चित्रण योजनाबद्ध है: कक्षाओं का अंतर सापेक्ष परिक्रमा काल पर आधारित है और कक्षाएँ वृत्ताकार मानी गई हैं; यह तारे या ग्रहों के आकार के पैमाने पर नहीं है।',
      ),
      L(
        'Similarity in size or equilibrium temperature does not establish habitability.',
        'आकार या संतुलन तापमान की समानता निवास-योग्यता सिद्ध नहीं करती।',
      ),
    ],
    conclusion: { classification, statement: conclusion },
    sources: exoplanetCitations(dataset, lang),
    chart,
  };
}

/* ================= 6. Which selected planets orbit faster? ================ */

export interface ShorterPeriodRequest {
  id: 'space-shorter-period';
  planetNames?: string[];
}

export function runShorterPeriod(
  req: ShorterPeriodRequest,
  dataset: ExoplanetDataset,
  lang: Language,
  level: ExplanationLevel,
): EvidenceResult {
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const requested =
    req.planetNames && req.planetNames.length > 0 ? req.planetNames : DEFAULT_PERIOD_SELECTION;

  const selected: Exoplanet[] = [];
  const seen = new Set<string>();
  for (const name of requested) {
    const p = getPlanet(dataset.planets, name);
    if (p && !seen.has(p.name)) {
      seen.add(p.name);
      selected.push(p);
    }
  }

  const withPeriod = selected.filter((p) => p.period !== null).sort((a, b) => (a.period ?? 0) - (b.period ?? 0));
  const missing = selected.filter((p) => p.period === null);
  const factsPlanets = withPeriod.map((p) => ({
    name: p.name,
    period: p.period as number,
    shorter: (p.period as number) < EARTH_PERIOD_DAYS,
  }));
  const nShorter = factsPlanets.filter((p) => p.shorter).length;
  const pctShorter = withPeriod.length > 0 ? (nShorter / withPeriod.length) * 100 : null;
  const shortest = factsPlanets[0] ?? null;
  const longest = factsPlanets[factsPlanets.length - 1] ?? null;

  let classification: Classification;
  if (withPeriod.length === 0) classification = 'insufficient_data';
  else if (missing.length > 0) classification = 'partially_supported';
  else classification = 'supported';

  const explanation = explainShorterPeriod(
    {
      planets: factsPlanets,
      selectedCount: selected.length,
      withPeriod: withPeriod.length,
      missingNames: missing.map((p) => p.name),
      nShorter,
      pctShorter,
      shortest,
      longest,
      earthPeriod: EARTH_PERIOD_DAYS,
      classification,
    },
    level,
    lang,
  );

  const shorterNames = factsPlanets.filter((p) => p.shorter).map((p) => p.name);

  const findings: EvidenceFinding[] = [
    {
      label: L('Selected planets', 'चयनित ग्रह'),
      value: `${selected.length}`,
      hint: L(`resolved against ${dataset.planets.length.toLocaleString('en-IN')} archive planets`, `${dataset.planets.length.toLocaleString('en-IN')} आर्काइव ग्रहों के विरुद्ध जाँचे गए`),
    },
    {
      label: L('With a reported orbital period', 'रिपोर्टेड परिक्रमा काल वाले'),
      value: `${withPeriod.length}`,
    },
    {
      label: L('Shorter than Earth (< 365.256 days)', 'पृथ्वी से कम (< 365.256 दिन)'),
      value: withPeriod.length > 0 ? `${nShorter} (${f1(pctShorter ?? 0)}%)` : '—',
    },
    {
      label: L('Longer than Earth', 'पृथ्वी से अधिक'),
      value: withPeriod.length > 0 ? `${withPeriod.length - nShorter}` : '—',
    },
    {
      label: L('Shortest period', 'सबसे कम परिक्रमा काल'),
      value: shortest ? `${shortest.name} · ${f2(shortest.period)} days` : '—',
    },
    {
      label: L('Longest period', 'सबसे लंबा परिक्रमा काल'),
      value: longest ? `${longest.name} · ${f2(longest.period)} days` : '—',
    },
    {
      label: L('Missing orbital period', 'अनुपलब्ध परिक्रमा काल'),
      value: missing.length > 0 ? missing.map((p) => p.name).join(', ') : L('None', 'कोई नहीं'),
    },
    {
      label: L('Earth reference period', 'पृथ्वी का संदर्भ काल'),
      value: `${f2(EARTH_PERIOD_DAYS)} days`,
      hint: L('1 astronomical unit; reference constant', '1 खगोलीय इकाई; संदर्भ स्थिरांक'),
    },
  ];

  const sortedAll = [...selected].sort(
    (a, b) => (a.period ?? Number.POSITIVE_INFINITY) - (b.period ?? Number.POSITIVE_INFINITY),
  );
  const evidenceRows = sortedAll.map((p) => [
    p.name,
    p.period !== null ? f2(p.period) : '—',
    p.period !== null ? `${f2(p.period / EARTH_PERIOD_DAYS)}×` : '—',
    p.period !== null ? (p.period < EARTH_PERIOD_DAYS ? L('Yes', 'हाँ') : L('No', 'नहीं')) : L('Not reported', 'उपलब्ध नहीं'),
  ]);

  const earthText = f2(EARTH_PERIOD_DAYS);
  let conclusion: string;
  if (classification === 'insufficient_data') {
    conclusion = L(
      `Insufficient data: none of the ${selected.length} selected planet${selected.length === 1 ? '' : 's'} has a reported orbital period in the archive snapshot.`,
      `अपर्याप्त डेटा: चयनित ${selected.length} ग्रहों में से किसी का भी परिक्रमा काल आर्काइव स्नैपशॉट में दर्ज नहीं है।`,
    );
  } else if (classification === 'supported') {
    conclusion = L(
      `Supported by the selected evidence: ${nShorter} of the ${withPeriod.length} selected planets with a reported orbital period (${f1(pctShorter ?? 0)}%) have orbital periods shorter than Earth's ${earthText} days${shorterNames.length > 0 ? `: ${shorterNames.join(', ')}` : ''}.`,
      `चयनित साक्ष्यों से समर्थित: रिपोर्टेड परिक्रमा काल वाले चयनित ${withPeriod.length} ग्रहों में से ${nShorter} (${f1(pctShorter ?? 0)}%) का परिक्रमा काल पृथ्वी के ${earthText} दिन से कम है${shorterNames.length > 0 ? `: ${shorterNames.join(', ')}` : ''}।`,
    );
  } else {
    conclusion = L(
      `Partially supported: ${nShorter} of the ${withPeriod.length} selected planets with a reported orbital period (${f1(pctShorter ?? 0)}%) orbit their star faster than Earth, but ${missing.length} selected planet${missing.length === 1 ? '' : 's'} (${missing.map((p) => p.name).join(', ')}) ${missing.length === 1 ? 'has' : 'have'} no reported period, so the answer is incomplete.`,
      `आंशिक रूप से समर्थित: रिपोर्टेड परिक्रमा काल वाले चयनित ${withPeriod.length} ग्रहों में से ${nShorter} (${f1(pctShorter ?? 0)}%) पृथ्वी से तेज़ी से अपने तारे का चक्कर लगाते हैं, लेकिन ${missing.length} चयनित ग्रह (${missing.map((p) => p.name).join(', ')}) का परिक्रमा काल उपलब्ध नहीं है, इसलिए उत्तर अधूरा है।`,
    );
  }

  const chart: EvidenceChartSpec = {
    kind: 'period-compare',
    planets: factsPlanets.map((p) => ({ name: p.name, period: p.period })),
    earthPeriod: EARTH_PERIOD_DAYS,
  };

  return {
    id: 'space-shorter-period',
    kind: 'space',
    question: L(
      'Which selected planets have shorter orbital periods than Earth?',
      'चयनित ग्रहों में से किनका परिक्रमा काल पृथ्वी से कम है?',
    ),
    datasetName: spaceDatasetName(lang),
    datasetDescription: spaceDatasetDescription(lang, dataset),
    periodLabel: L(`User selection · ${selected.length} planets`, `उपयोगकर्ता चयन · ${selected.length} ग्रह`),
    findings,
    evidenceColumns: [
      L('Planet', 'ग्रह'),
      L('Orbital period (days)', 'परिक्रमा काल (दिन)'),
      L('Relative to Earth', 'पृथ्वी के सापेक्ष'),
      L('Shorter than Earth?', 'पृथ्वी से कम?'),
    ],
    evidenceRows,
    explanation,
    missingInformation: [
      missing.length > 0
        ? L(
            `Selected planets with no reported orbital period: ${missing.map((p) => p.name).join(', ')}.`,
            `रिपोर्टेड परिक्रमा काल न होने वाले चयनित ग्रह: ${missing.map((p) => p.name).join(', ')}।`,
          )
        : L('All selected planets have a reported orbital period.', 'सभी चयनित ग्रहों का परिक्रमा काल उपलब्ध है।'),
      L(
        `Orbital period is not reported for ${dataset.planets.filter((p) => p.period === null).length.toLocaleString('en-IN')} of ${dataset.planets.length.toLocaleString('en-IN')} planets in the full snapshot.`,
        `पूरे स्नैपशॉट के ${dataset.planets.length.toLocaleString('en-IN')} ग्रहों में से ${dataset.planets.filter((p) => p.period === null).length.toLocaleString('en-IN')} का परिक्रमा काल उपलब्ध नहीं है।`,
      ),
      L(
        'Nothing in this dataset reports atmospheric or surface conditions, so no habitability inference is made.',
        'इस डेटासेट में वायुमंडलीय या सतह की स्थितियाँ नहीं हैं, इसलिए निवास-योग्यता का कोई अनुमान नहीं लगाया जाता।',
      ),
    ],
    limitations: [
      L(
        'This result applies only to the planets selected by the user, not to all exoplanets.',
        'यह परिणाम केवल उपयोगकर्ता द्वारा चुने गए ग्रहों पर लागू होता है, सभी बाह्यग्रहों पर नहीं।',
      ),
      L(
        'Discovery methods are more sensitive to short-period planets, so catalogue counts are not a fair census of all planets.',
        'खोज विधियाँ कम परिक्रमा काल वाले ग्रहों के प्रति अधिक संवेदनशील हैं, इसलिए कैटलॉग की गिनती सभी ग्रहों की निष्पक्ष गणना नहीं है।',
      ),
      L(
        `Earth's orbital period of ${earthText} days (1 astronomical unit) is a reference constant. A shorter period alone says nothing about a planet's radius, temperature or habitability.`,
        `पृथ्वी का परिक्रमा काल ${earthText} दिन (1 खगोलीय इकाई) एक संदर्भ स्थिरांक है। केवल कम परिक्रमा काल ग्रह की त्रिज्या, तापमान या निवास-योग्यता के बारे में कुछ नहीं बताता।`,
      ),
      L(
        'Measurement uncertainties on orbital periods are not propagated in this comparison.',
        'इस तुलना में परिक्रमा काल की माप अनिश्चितताएँ नहीं जोड़ी गई हैं।',
      ),
    ],
    conclusion: { classification, statement: conclusion },
    sources: exoplanetCitations(dataset, lang),
    chart,
  };
}

/** Re-exported helper used by tests and UI summaries. */
export function planetMassDescription(p: Exoplanet): string {
  return classifyMassProvenance(p.massProvenance).label;
}
