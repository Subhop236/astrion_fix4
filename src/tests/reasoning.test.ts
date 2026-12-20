import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PERIOD_SELECTION,
  GUIDED_INVESTIGATIONS,
  defaultGuidedRequestFor,
  defaultGuidedRequests,
  getGuidedMeta,
  keywordExamples,
  matchGuidedQuestion,
  runGuidedInvestigation,
} from '../engine/reasoning';
import type { Classification, EvidenceResult, ExplanationLevel, Language } from '../types';
import { loadRealClimate, loadRealExoplanets } from './fixtures';
import { makeExoplanetDataset, makePlanet, makeYearlyClimate } from './builders';

const climate = loadRealClimate();
const exoplanets = loadRealExoplanets();
const datasets = { climate, exoplanets };

function run(req: Parameters<typeof runGuidedInvestigation>[0], lang: Language = 'en', level: ExplanationLevel = 'student'): EvidenceResult {
  const out = runGuidedInvestigation(req, datasets, lang, level);
  if (!out.ok) throw new Error(out.error);
  return out.result;
}

function expectCompleteShape(result: EvidenceResult) {
  expect(result.question.length).toBeGreaterThan(10);
  expect(result.datasetName.length).toBeGreaterThan(3);
  expect(result.findings.length).toBeGreaterThan(0);
  expect(result.evidenceRows.length).toBeGreaterThan(0);
  expect(result.evidenceColumns.length).toBeGreaterThan(0);
  expect(result.explanation.length).toBeGreaterThan(0);
  expect(result.missingInformation.length).toBeGreaterThan(0);
  expect(result.limitations.length).toBeGreaterThan(0);
  expect(result.sources.length).toBeGreaterThanOrEqual(2);
  expect(result.conclusion.statement.length).toBeGreaterThan(10);
  expect(result.chart).toBeTruthy();
  for (const row of result.evidenceRows) {
    // Every row must align with the header; missing values are rendered as em dash, never dropped.
    expect(row).toHaveLength(result.evidenceColumns.length);
  }
}

describe('guided investigations registry', () => {
  it('defines exactly six guided investigations with English and Hindi metadata', () => {
    expect(GUIDED_INVESTIGATIONS).toHaveLength(6);
    expect(GUIDED_INVESTIGATIONS.map((g) => g.id)).toEqual([
      'climate-temperature-trend',
      'climate-rainfall-compare',
      'climate-baseline-anomaly',
      'space-earth-sized',
      'space-trappist-differences',
      'space-shorter-period',
    ]);
    for (const meta of GUIDED_INVESTIGATIONS) {
      expect(meta.questionEn).not.toBe(meta.questionHi);
      expect(meta.shortEn.length).toBeGreaterThan(3);
      expect(meta.shortHi.length).toBeGreaterThan(3);
      expect(getGuidedMeta(meta.id).id).toBe(meta.id);
    }
    expect(defaultGuidedRequests()).toHaveLength(6);
    for (const meta of GUIDED_INVESTIGATIONS) {
      expect(defaultGuidedRequestFor(meta.id).id).toBe(meta.id);
    }
    expect(DEFAULT_PERIOD_SELECTION).toEqual(['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b', 'Kepler-452 b', '55 Cnc d']);
  });
});

describe('guided investigations on the bundled data', () => {
  it('1. temperature trend: Jamshedpur 1991–2025 is supported with a positive CI excluding zero', () => {
    const r = run(defaultGuidedRequestFor('climate-temperature-trend'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('supported');
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('+0.31');
    const prose = r.explanation.join('\n');
    expect(prose).toContain('+0.19');
    expect(prose).toContain('+0.42');
    expect(prose).toContain('+1.04');
    expect(text).toContain('2016');
    expect(text).toContain('1992');
    expect(r.chart.kind).toBe('temperature-trend');
    expect(r.periodLabel).toContain('1991');
    expect(r.periodLabel).toContain('2025');
    // Local evidence does not claim a global cause.
    expect(r.limitations.join(' ').toLowerCase()).toMatch(/cause|causal|attribut|local/);
  });

  it('1b. temperature trend: changing city and range changes the computed evidence', () => {
    const delhi = run({
      id: 'climate-temperature-trend',
      cityId: 'delhi',
      startYear: 1991,
      endYear: 2025,
      baselineStart: 1991,
      baselineEnd: 2020,
    });
    const jamshedpur = run(defaultGuidedRequestFor('climate-temperature-trend'));
    expect(delhi.findings).not.toEqual(jamshedpur.findings);
    expect(delhi.question).not.toBe(jamshedpur.question);
    expect(['supported', 'partially_supported', 'not_supported']).toContain(delhi.conclusion.classification);

    const short = run({
      id: 'climate-temperature-trend',
      cityId: 'jamshedpur',
      startYear: 2018,
      endYear: 2025,
      baselineStart: 1991,
      baselineEnd: 2020,
    });
    expect(short.conclusion.classification).toBe('insufficient_data');
  });

  it('2. rainfall comparison: Ranchi is wetter than Jamshedpur and the result is supported', () => {
    const r = run(defaultGuidedRequestFor('climate-rainfall-compare'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('supported');
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('1,233.6');
    expect(text).toContain('1,338.1');
    expect(r.chart.kind).toBe('rainfall-compare');
    // Swapping the city order flips the names but not the conclusion.
    const swapped = run({
      id: 'climate-rainfall-compare',
      cityAId: 'ranchi',
      cityBId: 'jamshedpur',
      startYear: 1991,
      endYear: 2025,
    });
    expect(swapped.conclusion.classification).toBe('supported');
    expect(swapped.question).not.toBe(r.question);
  });

  it('3. baseline anomaly: recent 2014–2025 is warmer than the 1991–2020 baseline (supported)', () => {
    const r = run(defaultGuidedRequestFor('climate-baseline-anomaly'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('supported');
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('+0.46');
    expect(text).toContain('1991–2020');
    expect(r.chart.kind).toBe('anomaly');
    // The baseline is always stated in the question/explanation.
    expect(`${r.question} ${r.datasetDescription} ${r.explanation.join(' ')}`).toContain('1991');
  });

  it('3b. changing only the baseline period changes the anomaly and the classification', () => {
    const early = run({
      id: 'climate-baseline-anomaly',
      cityId: 'jamshedpur',
      baselineStart: 1991,
      baselineEnd: 2000,
      recentStart: 2021,
      recentEnd: 2025,
    });
    const late = run({
      id: 'climate-baseline-anomaly',
      cityId: 'jamshedpur',
      baselineStart: 2001,
      baselineEnd: 2020,
      recentStart: 2021,
      recentEnd: 2025,
    });
    expectCompleteShape(early);
    expectCompleteShape(late);
    const anomaly = (result: EvidenceResult) =>
      result.findings.find((finding) => /Anomaly \(recent/i.test(finding.label))?.value;
    expect(anomaly(early)).toBe('+0.80°C');
    expect(anomaly(late)).toBe('+0.30°C');
    expect(early.conclusion.classification).toBe('supported');
    // The raw 2001–2020 anomaly is 0.299 °C, just below the documented 0.3 °C rule.
    expect(late.conclusion.classification).toBe('partially_supported');
    expect(early.evidenceRows.some((row) => row[3] === 'Baseline')).toBe(true);
    expect(late.evidenceRows.some((row) => row[3] === 'Baseline')).toBe(true);
  });

  it('4. Earth-sized is not the same as Earth-like: classified not_supported', () => {
    const r = run(defaultGuidedRequestFor('space-earth-sized'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('not_supported');
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('764');
    expect(text).toContain('34');
    expect(r.chart.kind).toBe('earth-sized-temps');
    // Never claims any planet is habitable or that Earth-sized planets cannot host life.
    expect(r.conclusion.statement.toLowerCase()).not.toMatch(/habitable|no life|cannot support life/);
  });

  it('5. TRAPPIST-1 differences: seven planets with distinct period, flux and temperature ranges', () => {
    const r = run(defaultGuidedRequestFor('space-trappist-differences'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('supported');
    expect(r.evidenceRows.length).toBeGreaterThanOrEqual(7);
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('7');
    expect(text).toContain('1.51');
    expect(text).toContain('18.77');
    expect(r.chart.kind).toBe('trappist');
  });

  it('6. shorter-period planets: three of the five default planets orbit faster than Earth', () => {
    const r = run(defaultGuidedRequestFor('space-shorter-period'));
    expectCompleteShape(r);
    expect(r.conclusion.classification).toBe('supported');
    const text = r.findings.map((f) => `${f.label} ${f.value}`).join('\n');
    expect(text).toContain('3');
    expect(text).toContain('365.256');
    expect(r.chart.kind).toBe('period-compare');
  });

  it('renders every guided investigation in Hindi with different text', () => {
    for (const meta of GUIDED_INVESTIGATIONS) {
      const en = run(defaultGuidedRequestFor(meta.id), 'en');
      const hi = run(defaultGuidedRequestFor(meta.id), 'hi');
      expect(hi.conclusion.classification).toBe(en.conclusion.classification);
      expect(hi.question).not.toBe(en.question);
      expect(hi.conclusion.statement).not.toBe(en.conclusion.statement);
      expect(hi.explanation.join(' ')).not.toBe(en.explanation.join(' '));
      expect(hi.conclusion.statement).toMatch(/[\u0900-\u097F]/);
    }
  });

  it('offers three distinct explanation levels for every investigation', () => {
    for (const meta of GUIDED_INVESTIGATIONS) {
      const beginner = run(defaultGuidedRequestFor(meta.id), 'en', 'beginner');
      const student = run(defaultGuidedRequestFor(meta.id), 'en', 'student');
      const advanced = run(defaultGuidedRequestFor(meta.id), 'en', 'advanced');
      expect(beginner.explanation.join(' ')).not.toBe(student.explanation.join(' '));
      expect(student.explanation.join(' ')).not.toBe(advanced.explanation.join(' '));
      expect(advanced.findings.length).toBeGreaterThanOrEqual(beginner.findings.length);
    }
  });

  it('returns a structured error instead of throwing when a dataset is not loaded', () => {
    const missingClimate = runGuidedInvestigation(defaultGuidedRequestFor('climate-temperature-trend'), { exoplanets }, 'en', 'student');
    expect(missingClimate.ok).toBe(false);
    expect(missingClimate.ok ? '' : missingClimate.error).toMatch(/climate dataset/i);
    const missingSpace = runGuidedInvestigation(defaultGuidedRequestFor('space-earth-sized'), { climate }, 'hi', 'student');
    expect(missingSpace.ok).toBe(false);
    expect(missingSpace.ok ? '' : missingSpace.error).toMatch(/[\u0900-\u097F]/);
  });
});

/* ------------------------- Classification boundaries ---------------------- */

function classifyTemp(temps: number[]): Classification {
  const startYear = 2001;
  const data = makeYearlyClimate([
    { id: 'a', name: 'City A', years: temps.map((temp, i) => ({ year: startYear + i, temp, annualPrecip: 1000 })) },
  ]);
  const out = runGuidedInvestigation(
    { id: 'climate-temperature-trend', cityId: 'a', startYear, endYear: startYear + temps.length - 1, baselineStart: startYear, baselineEnd: startYear + 9 },
    { climate: data },
    'en',
    'student',
  );
  if (!out.ok) throw new Error(out.error);
  return out.result.conclusion.classification;
}

function classifyRain(aTotals: number[], bTotals: number[]): Classification {
  const startYear = 2001;
  const data = makeYearlyClimate([
    { id: 'a', name: 'City A', years: aTotals.map((p, i) => ({ year: startYear + i, temp: 20, annualPrecip: p })) },
    { id: 'b', name: 'City B', years: bTotals.map((p, i) => ({ year: startYear + i, temp: 20, annualPrecip: p })) },
  ]);
  const out = runGuidedInvestigation(
    { id: 'climate-rainfall-compare', cityAId: 'a', cityBId: 'b', startYear, endYear: startYear + aTotals.length - 1 },
    { climate: data },
    'en',
    'student',
  );
  if (!out.ok) throw new Error(out.error);
  return out.result.conclusion.classification;
}

function classifyAnomaly(baselineTemps: number[], recentTemps: number[]): Classification {
  const startYear = 2001;
  const years = [...baselineTemps, ...recentTemps];
  const data = makeYearlyClimate([
    { id: 'a', name: 'City A', years: years.map((temp, i) => ({ year: startYear + i, temp, annualPrecip: 1000 })) },
  ]);
  const bEnd = startYear + baselineTemps.length - 1;
  const out = runGuidedInvestigation(
    {
      id: 'climate-baseline-anomaly',
      cityId: 'a',
      baselineStart: startYear,
      baselineEnd: bEnd,
      recentStart: bEnd + 1,
      recentEnd: startYear + years.length - 1,
    },
    { climate: data },
    'en',
    'student',
  );
  if (!out.ok) throw new Error(out.error);
  return out.result.conclusion.classification;
}

describe('classification thresholds (documented rules)', () => {
  it('temperature trend: insufficient <15 years, not_supported <0.2 °C total, supported when CI excludes 0, else partial', () => {
    // Only 10 years → insufficient.
    expect(classifyTemp(Array.from({ length: 10 }, (_, i) => 20 + i * 0.1))).toBe('insufficient_data');
    // 20 years, flat → total change 0 → not_supported.
    expect(classifyTemp(Array.from({ length: 20 }, () => 25))).toBe('not_supported');
    // 20 years with a tiny 0.1 °C total drift → still below 0.2 °C → not_supported.
    expect(classifyTemp(Array.from({ length: 20 }, (_, i) => 25 + i * 0.005))).toBe('not_supported');
    // 20 years, perfectly linear warming of 0.1 °C/year → total +1.9 °C, CI excludes 0 → supported.
    expect(classifyTemp(Array.from({ length: 20 }, (_, i) => 20 + i * 0.1))).toBe('supported');
    // 20 years, cooling by 0.1 °C/year → supported (direction is negative, interval still excludes 0).
    expect(classifyTemp(Array.from({ length: 20 }, (_, i) => 22 - i * 0.1))).toBe('supported');
    // 20 years, noisy rise: large scatter around a modest slope so the 95% CI spans zero → partially_supported.
    const noisy = Array.from({ length: 20 }, (_, i) => 20 + i * 0.03 + (i % 2 === 0 ? 1.2 : -1.2));
    expect(classifyTemp(noisy)).toBe('partially_supported');
  });

  it('rainfall comparison: insufficient <5 years, not_supported is never used, small differences are partial', () => {
    expect(classifyRain([1000, 1000, 1000, 1000], [1200, 1200, 1200, 1200])).toBe('insufficient_data');
    // Clear difference, wetter city wins every shared year → supported.
    expect(classifyRain(Array(10).fill(1000), Array(10).fill(1200))).toBe('supported');
    // Difference under 5% of the drier mean → partially_supported even if one city wins every year.
    expect(classifyRain(Array(10).fill(1000), Array(10).fill(1020))).toBe('partially_supported');
    // Exactly 5% difference with 5/10 shared years for the wetter city (50% < 60%) → partially_supported.
    expect(classifyRain(Array(10).fill(1000), [1400, 1400, 1400, 1400, 1400, 700, 700, 700, 700, 700])).toBe('partially_supported');
    // Clear 10% mean gap, but the higher-mean city wins only 5/10 shared years (50% < 60%) → partially_supported.
    expect(classifyRain(Array(10).fill(1000), [1500, 1500, 1500, 1500, 1500, 700, 700, 700, 700, 700])).toBe('partially_supported');
    // Clear 10% mean gap and the higher-mean city wins 6/10 shared years (60% >= 60%) → supported.
    expect(classifyRain(Array(10).fill(1000), [1300, 1300, 1300, 1300, 1300, 1300, 800, 800, 800, 800])).toBe('supported');
    expect(classifyRain(Array(10).fill(1000), [1500, 1500, 1500, 1500, 1500, 1500, 500, 500, 500, 500])).toBe('supported');
    // Ties never count as wins for either city.
    expect(classifyRain(Array(10).fill(1000), Array(10).fill(1000))).toBe('partially_supported');
  });

  it('baseline anomaly: needs 10 baseline + 5 recent years, |anomaly| <0.15 not_supported, >=0.3 with 70% consistency supported, else partial', () => {
    const base = Array(15).fill(20);
    // Too few recent years → insufficient.
    expect(classifyAnomaly(base, [21, 21, 21, 21])).toBe('insufficient_data');
    // Too short a baseline → insufficient.
    expect(classifyAnomaly(Array(9).fill(20), [21, 21, 21, 21, 21])).toBe('insufficient_data');
    // Flat recent years → anomaly 0 → not_supported.
    expect(classifyAnomaly(base, Array(5).fill(20))).toBe('not_supported');
    // Anomaly +0.1 °C → below 0.15 → not_supported.
    expect(classifyAnomaly(base, Array(5).fill(20.1))).toBe('not_supported');
    // Anomaly +0.5 °C, all five recent years above baseline → supported.
    expect(classifyAnomaly(base, Array(5).fill(20.5))).toBe('supported');
    // Anomaly +0.3 exactly with 4/5 years above (80% ≥ 70%) → supported.
    expect(classifyAnomaly(base, [20.4, 20.4, 20.4, 20.4, 20.0])).toBe('supported');
    // Anomaly +0.3 but only 3/5 years above (60% < 70%) → partially_supported.
    expect(classifyAnomaly(base, [20.5, 20.5, 20.5, 20.0, 20.0])).toBe('partially_supported');
    // Anomaly +0.5 but only 2/5 years above → means don't add up: recent mean = 20.5 requires all above. Use 0.2 anomaly with all above → partial.
    expect(classifyAnomaly(base, Array(5).fill(20.2))).toBe('partially_supported');
    // A cooling anomaly works symmetrically: -0.5 °C → supported.
    expect(classifyAnomaly(base, Array(5).fill(19.5))).toBe('supported');
  });

  it('space investigations: Earth-sized needs Earth-sized planets with eq. temp; TRAPPIST-1 needs its planets; shorter-period depends on missing periods', () => {
    const earthResult = (planets: ReturnType<typeof makePlanet>[]) =>
      runGuidedInvestigation({ id: 'space-earth-sized' }, { exoplanets: makeExoplanetDataset(planets) }, 'en', 'student');
    const noEarth = earthResult([makePlanet('Big b', { radius: 5, eqTemp: 500 })]);
    expect(noEarth.ok && noEarth.result.conclusion.classification).toBe('insufficient_data');
    const earthNoTemp = earthResult([makePlanet('Rocky b', { radius: 1.0 })]);
    expect(earthNoTemp.ok && earthNoTemp.result.conclusion.classification).toBe('insufficient_data');
    const earthWithTemp = earthResult([makePlanet('Rocky b', { radius: 1.0, eqTemp: 300 })]);
    expect(earthWithTemp.ok && earthWithTemp.result.conclusion.classification).toBe('not_supported');
    // Boundary radii are inclusive on both ends.
    const boundary = earthResult([
      makePlanet('Lower b', { radius: 0.8, eqTemp: 400 }),
      makePlanet('Upper b', { radius: 1.4, eqTemp: 200 }),
      makePlanet('Outside b', { radius: 1.41, eqTemp: 250 }),
    ]);
    expect(boundary.ok).toBe(true);
    if (boundary.ok) {
      expect(boundary.result.conclusion.classification).toBe('not_supported');
      expect(boundary.result.findings.map((f) => f.value).join(' ')).toContain('2');
    }

    const trapNone = runGuidedInvestigation(
      { id: 'space-trappist-differences' },
      { exoplanets: makeExoplanetDataset([makePlanet('Other b', { radius: 1, period: 10, eqTemp: 300 })]) },
      'en',
      'student',
    );
    expect(trapNone.ok && trapNone.result.conclusion.classification).toBe('insufficient_data');
    const trapOk = runGuidedInvestigation(
      { id: 'space-trappist-differences' },
      {
        exoplanets: makeExoplanetDataset([
          makePlanet('TRAPPIST-1 b', { host: 'TRAPPIST-1', radius: 1.1, period: 1.5, eqTemp: 400, insolation: 4 }),
          makePlanet('TRAPPIST-1 c', { host: 'TRAPPIST-1', radius: 0.9, period: 6, eqTemp: 250, insolation: 1 }),
        ]),
      },
      'en',
      'student',
    );
    expect(trapOk.ok && trapOk.result.conclusion.classification).toBe('supported');

    const shorter = (planets: ReturnType<typeof makePlanet>[]) =>
      runGuidedInvestigation(
        { id: 'space-shorter-period', planetNames: planets.map((p) => p.name) },
        { exoplanets: makeExoplanetDataset(planets) },
        'en',
        'student',
      );
    const none = shorter([makePlanet('A b', { period: null })]);
    expect(none.ok && none.result.conclusion.classification).toBe('insufficient_data');
    const someMissing = shorter([makePlanet('A b', { period: 10 }), makePlanet('B b', { period: null })]);
    expect(someMissing.ok && someMissing.result.conclusion.classification).toBe('partially_supported');
    const allPresent = shorter([makePlanet('A b', { period: 10 }), makePlanet('B b', { period: 400 })]);
    expect(allPresent.ok && allPresent.result.conclusion.classification).toBe('supported');
  });
});

describe('keyword matcher (transparent rule table, not a language model)', () => {
  it('matches each of the six supported topics', () => {
    expect(matchGuidedQuestion('Has Delhi warmed over the selected years?')?.id).toBe('climate-temperature-trend');
    expect(matchGuidedQuestion('Which city gets more rainfall?')?.id).toBe('climate-rainfall-compare');
    expect(matchGuidedQuestion('How does the recent temperature compare with the baseline anomaly?')?.id).toBe('climate-baseline-anomaly');
    expect(matchGuidedQuestion('Are Earth-sized planets Earth-like?')?.id).toBe('space-earth-sized');
    expect(matchGuidedQuestion('How do TRAPPIST-1 planets differ?')?.id).toBe('space-trappist-differences');
    expect(matchGuidedQuestion('Which planets have a shorter orbital period than Earth?')?.id).toBe('space-shorter-period');
  });

  it('matches the Hindi example questions', () => {
    const examples = keywordExamples('hi');
    expect(examples).toHaveLength(6);
    expect(matchGuidedQuestion(examples[0])?.id).toBe('climate-temperature-trend');
    expect(matchGuidedQuestion(examples[1])?.id).toBe('climate-rainfall-compare');
    expect(matchGuidedQuestion(examples[2])?.id).toBe('climate-baseline-anomaly');
    expect(matchGuidedQuestion(examples[3])?.id).toBe('space-earth-sized');
    expect(matchGuidedQuestion(examples[4])?.id).toBe('space-trappist-differences');
    expect(matchGuidedQuestion(examples[5])?.id).toBe('space-shorter-period');
    expect(keywordExamples('en')).toHaveLength(6);
  });

  it('returns null for unsupported, vague or unrelated questions instead of guessing', () => {
    expect(matchGuidedQuestion('What is the weather tomorrow in Mumbai?')).toBeNull();
    expect(matchGuidedQuestion('Who will win the cricket match?')).toBeNull();
    expect(matchGuidedQuestion('Tell me about black holes')).toBeNull();
    expect(matchGuidedQuestion('temperature')).toBeNull(); // only one keyword group
    expect(matchGuidedQuestion('rain')).toBeNull();
    expect(matchGuidedQuestion('ear')).toBeNull();
    expect(matchGuidedQuestion('')).toBeNull();
    expect(matchGuidedQuestion('   ?!  ')).toBeNull();
    expect(matchGuidedQuestion('xyz')).toBeNull();
  });

  it('is case-insensitive and tolerates punctuation', () => {
    expect(matchGuidedQuestion('TRAPPIST-1??')?.id).toBe('space-trappist-differences');
    expect(matchGuidedQuestion('Are EARTH-SIZED planets earth-like?')?.id).toBe('space-earth-sized');
    expect(matchGuidedQuestion('Which city gets MORE RAINFALL, Delhi or Mumbai?')?.id).toBe('climate-rainfall-compare');
  });
});
