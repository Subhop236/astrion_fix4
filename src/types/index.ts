export * from './data';
export * from './climate';
export * from './live';

export type Language = 'en' | 'hi';
export type ExplanationLevel = 'beginner' | 'student' | 'advanced';
export type TextSize = 'normal' | 'large' | 'xlarge';
export type MotionPreference = 'system' | 'reduce';
export type ContrastPreference = 'normal' | 'high';
export type ThemePreference = 'light' | 'dark';

export interface Preferences {
  language: Language;
  explanationLevel: ExplanationLevel;
  textSize: TextSize;
  contrast: ContrastPreference;
  motion: MotionPreference;
  theme: ThemePreference;
}

export type Classification = 'supported' | 'partially_supported' | 'not_supported' | 'insufficient_data';

export type InvestigationKind = 'climate' | 'space';

export type GuidedInvestigationId =
  | 'climate-temperature-trend'
  | 'climate-rainfall-compare'
  | 'climate-baseline-anomaly'
  | 'space-earth-sized'
  | 'space-trappist-differences'
  | 'space-shorter-period';

export interface SourceCitation {
  label: string;
  url: string;
  note?: string;
}

export interface EvidenceFinding {
  label: string;
  value: string;
  hint?: string;
}

export interface EvidenceResult {
  id: GuidedInvestigationId;
  kind: InvestigationKind;
  /** Localised question text for the current language. */
  question: string;
  datasetName: string;
  datasetDescription: string;
  periodLabel: string;
  findings: EvidenceFinding[];
  evidenceColumns: string[];
  evidenceRows: string[][];
  /** Deterministic, template-based explanation paragraphs for the chosen level/language. */
  explanation: string[];
  missingInformation: string[];
  limitations: string[];
  conclusion: {
    classification: Classification;
    statement: string;
  };
  sources: SourceCitation[];
  chart: EvidenceChartSpec;
}

export type EvidenceChartSpec =
  | {
      kind: 'temperature-trend';
      years: number[];
      annual: (number | null)[];
      movingAverage: (number | null)[];
      trend: { intercept: number; slopePerYear: number } | null;
      baseline: number | null;
      baselineLabel: string;
      cityName: string;
      unit: string;
    }
  | {
      kind: 'rainfall-compare';
      years: number[];
      cityA: { name: string; values: (number | null)[] };
      cityB: { name: string; values: (number | null)[] };
      meanA: number | null;
      meanB: number | null;
    }
  | {
      kind: 'anomaly';
      years: number[];
      anomalies: (number | null)[];
      recentStart: number;
      recentEnd: number;
      recentMeanAnomaly: number | null;
      baselineMean: number | null;
      cityName: string;
      unit: string;
    }
  | {
      kind: 'earth-sized-temps';
      bins: { label: string; from: number; to: number; count: number }[];
      earthEqTemp: number;
      median: number | null;
      n: number;
    }
  | {
      kind: 'trappist';
      planets: { name: string; radius: number | null; eqTemp: number | null; insolation: number | null; period: number | null }[];
      earthEqTemp: number;
    }
  | {
      kind: 'period-compare';
      planets: { name: string; period: number }[];
      earthPeriod: number;
    };

/* -------------------------- Saved investigations ------------------------- */

export interface SavedInvestigation {
  id: string;
  title: string;
  kind: 'climate' | 'evidence' | 'compare' | 'mission';
  question: string;
  route: string;
  params: Record<string, string | number | boolean>;
  findings: EvidenceFinding[];
  conclusion?: { classification?: Classification; statement: string };
  explanation?: string;
  limitations: string[];
  sources: SourceCitation[];
  units?: string;
  periodLabel?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------ Recents ---------------------------------- */

export interface RecentItem {
  id: string;
  title: string;
  route: string;
  kind: 'climate' | 'space' | 'dataset' | 'evidence';
  viewedAt: string;
}

/* ------------------------------ Missions --------------------------------- */

export interface MissionProgress {
  missionId: string;
  completed: boolean;
  hypothesis?: string;
  answer?: string;
  stepsDone: string[];
  completedAt?: string;
  updatedAt: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  termHi?: string;
  category: 'climate' | 'space' | 'statistics' | 'scientific-method';
  short: string;
  body: string;
  formula?: string;
  relatedRoute?: string;
  relatedLabel?: string;
}
