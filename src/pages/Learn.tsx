/** Learn — a visual glossary with small data-shaped diagrams, reading levels, conclusion legend and chart checks. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { GLOSSARY } from '../data/glossary';
import type { GlossaryEntry } from '../types';
import { usePageTitle, useUi } from '../app/hooks';
import { CLASSIFICATION_META, ClassificationBadge } from '../components/ui';
import { classNames } from '../utils/format';

type CategoryFilter = 'all' | GlossaryEntry['category'];

const CATEGORIES: { id: CategoryFilter; en: string; hi: string }[] = [
  { id: 'all', en: 'All terms', hi: 'सभी शब्द' },
  { id: 'climate', en: 'Climate', hi: 'जलवायु' },
  { id: 'space', en: 'Space', hi: 'अंतरिक्ष' },
  { id: 'statistics', en: 'Statistics', hi: 'सांख्यिकी' },
  { id: 'scientific-method', en: 'Scientific method', hi: 'वैज्ञानिक विधि' },
];

const CATEGORY_LABEL: Record<GlossaryEntry['category'], { en: string; hi: string }> = {
  climate: { en: 'Climate', hi: 'जलवायु' },
  space: { en: 'Space', hi: 'अंतरिक्ष' },
  statistics: { en: 'Statistics', hi: 'सांख्यिकी' },
  'scientific-method': { en: 'Scientific method', hi: 'वैज्ञानिक विधि' },
};

/* --------------------------- Small glossary visuals ----------------------- */

function EntryDiagram({ entry }: { entry: GlossaryEntry }) {
  const { t } = useUi();
  const common = 'h-12 w-20 shrink-0 rounded-lg border border-line/50 bg-surface-2/70 p-1';
  switch (entry.id) {
    case 'mean':
    case 'median':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: sorted dots with the centre marked', 'चित्र: क्रम में बिंदु और मध्य चिह्नित')}>
          {[26, 30, 34, 34, 38, 42, 48].map((h, i) => (
            <circle key={i} cx={12 + i * 12} cy={48 - h} r={3.2} fill={i === 3 ? '#21867D' : '#526BA5'} opacity={i === 3 ? 1 : 0.65} />
          ))}
          <line x1="6" y1="28" x2="90" y2="28" stroke="#21867D" strokeWidth="1.4" strokeDasharray="3 3" />
        </svg>
      );
    case 'trend':
    case 'ols':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: points with an upward fitted line', 'चित्र: बिंदु और ऊपर जाती ढली हुई रेखा')}>
          <line x1="8" y1="48" x2="88" y2="48" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
          {[42, 38, 35, 31, 27, 24, 19, 15].map((y, i) => (
            <circle key={i} cx={12 + i * 10} cy={y} r="2.4" fill="#526BA5" />
          ))}
          <line x1="8" y1="43" x2="88" y2="15" stroke="#21867D" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'confidence-interval':
    case 'uncertainty':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: estimate with a confidence whisker', 'चित्र: अनुमान और विश्वास सीमा')}>
          <line x1="10" y1="28" x2="86" y2="28" stroke="#526BA5" strokeWidth="1.4" strokeOpacity="0.4" />
          <line x1="10" y1="28" x2="58" y2="28" stroke="#21867D" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.3" />
          <line x1="10" y1="20" x2="10" y2="36" stroke="#21867D" strokeWidth="1.6" />
          <line x1="58" y1="20" x2="58" y2="36" stroke="#21867D" strokeWidth="1.6" />
          <circle cx="34" cy="28" r="4" fill="#21867D" />
          <line x1="86" y1="14" x2="86" y2="42" stroke="#B44747" strokeWidth="1.4" strokeDasharray="2 3" />
        </svg>
      );
    case 'anomaly':
    case 'baseline':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: bars above and below a baseline', 'चित्र: आधार के ऊपर और नीचे स्तंभ')}>
          <line x1="6" y1="30" x2="90" y2="30" stroke="#52616D" strokeWidth="1.4" strokeDasharray="4 3" />
          {[-4, 6, 12, -6, 16, 20, 10].map((v, i) => (
            <rect key={i} x={10 + i * 12} y={v > 0 ? 30 - v : 30} width="7" height={Math.abs(v)} rx="1.5" fill={v > 0 ? '#A66B21' : '#526BA5'} />
          ))}
        </svg>
      );
    case 'moving-average':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: jagged points smoothed by a moving average', 'चित्र: चल औसत से सरल किए बिंदु')}>
          <polyline points="8,38 20,20 32,42 44,26 56,36 68,18 80,32 88,24" fill="none" stroke="#526BA5" strokeWidth="1.4" strokeOpacity="0.55" />
          <path d="M8 36 C24 28 34 34 46 30 C58 26 70 24 88 20" fill="none" stroke="#21867D" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'earth-sized':
    case 'earth-like':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: planet radii compared with Earth', 'चित्र: पृथ्वी से तुलना की गई ग्रह त्रिज्याएँ')}>
          <circle cx="22" cy="30" r="7" fill="#6FA9D8" />
          <circle cx="49" cy="30" r="11" fill="#D7A85B" />
          <circle cx="76" cy="30" r="4.5" fill="#B98A65" />
          <circle cx="36" cy="30" r="4" fill="#68B8A8" />
          <line x1="8" y1="46" x2="88" y2="46" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
        </svg>
      );
    case 'orbital-period':
    case 'insolation':
    case 'equilibrium-temperature':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: planet orbiting a star', 'चित्र: तारे की परिक्रमा करता ग्रह')}>
          <circle cx="48" cy="28" r="7" fill="#EDAA4C" />
          <ellipse cx="48" cy="28" rx="36" ry="17" fill="none" stroke="#526BA5" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx="82" cy="28" r="4" fill="#86BCF7" />
          <circle cx="18" cy="28" r="3" fill="#A9BACA" />
        </svg>
      );
    case 'rainfall-total':
    case 'rainy-day':
    case 'monsoon':
    case 'reanalysis':
    case 'climate-weather':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: daily bars summing to an annual total', 'चित्र: दैनिक स्तंभ जो वार्षिक कुल बनाते हैं')}>
          {[10, 22, 8, 32, 18, 26, 6, 14].map((h, i) => (
            <rect key={i} x={9 + i * 10} y={46 - h} width="6" height={h} rx="1.5" fill="#21867D" opacity={0.45 + (i % 3) * 0.2} />
          ))}
          <line x1="6" y1="47" x2="90" y2="47" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        </svg>
      );
    case 'missing-data':
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: a gap in a series, not a zero', 'चित्र: श्रृंखला में रिक्ति, शून्य नहीं')}>
          <polyline points="8,36 22,30 36,34" fill="none" stroke="#526BA5" strokeWidth="1.8" />
          <line x1="40" y1="12" x2="40" y2="46" stroke="#B44747" strokeWidth="1.2" strokeDasharray="2 3" />
          <line x1="56" y1="12" x2="56" y2="46" stroke="#B44747" strokeWidth="1.2" strokeDasharray="2 3" />
          <polyline points="60,28 74,22 88,18" fill="none" stroke="#526BA5" strokeWidth="1.8" />
          <text x="48" y="34" textAnchor="middle" fontSize="10" fill="#B44747">—</text>
        </svg>
      );
    default:
      if (entry.category === 'space') {
        return (
          <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: circles of different sizes', 'चित्र: भिन्न आकार के वृत्त')}>
            <circle cx="24" cy="30" r="9" fill="#526BA5" opacity="0.8" />
            <circle cx="54" cy="28" r="14" fill="#21867D" opacity="0.65" />
            <circle cx="78" cy="34" r="6" fill="#A66B21" opacity="0.8" />
          </svg>
        );
      }
      if (entry.category === 'climate') {
        return (
          <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: a series of yearly values', 'चित्र: वार्षिक मानों की श्रृंखला')}>
            <polyline points="8,38 20,32 32,36 44,26 56,29 68,20 80,24 88,16" fill="none" stroke="#21867D" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="46" x2="88" y2="46" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 96 56" className={common} role="img" aria-label={t('Diagram: a balance scale weighing evidence', 'चित्र: साक्ष्य तौलता तराज़ू')}>
          <line x1="48" y1="12" x2="48" y2="44" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
          <line x1="20" y1="20" x2="76" y2="20" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
          <circle cx="20" cy="30" r="8" fill="#21867D" opacity="0.55" />
          <circle cx="76" cy="30" r="8" fill="#A66B21" opacity="0.55" />
          <line x1="34" y1="46" x2="62" y2="46" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
        </svg>
      );
  }
}

/* ---------------------------------- Page ---------------------------------- */

export default function LearnPage() {
  const { t, language } = useUi();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(GLOSSARY[0]?.id ?? null);

  usePageTitle(t('Learn & Glossary', 'सीखें और शब्दावली'));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return [entry.term, entry.termHi ?? '', entry.short, entry.body].join(' ').toLowerCase().includes(q);
    });
  }, [category, query]);

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Learn', 'सीखें')}</p>
          <h1 className="h-page text-ink">{t('Learn & Glossary', 'सीखें और शब्दावली')}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
            {t(
              'Short definitions, small diagrams, what each conclusion badge means, and a five-check habit for reading charts.',
              'छोटी परिभाषाएँ, छोटे चित्र, हर निष्कर्ष बैज का अर्थ, और चार्ट पढ़ने की पाँच-जाँच आदत।',
            )}
          </p>
        </div>
        <Link to="/evidence" className="btn btn-primary btn-sm">
          {t('Try it in the Evidence Engine', 'साक्ष्य इंजन में आज़माइए')} <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </header>

      {/* Visual guide */}
      <section className="mb-4 grid gap-3 lg:grid-cols-3" aria-label={t('How to read ASTRION results', 'ASTRION परिणाम कैसे पढ़ें')}>
        <article className="card flex min-w-0 flex-col p-4">
          <h2 className="text-sm font-bold text-ink">{t('Three explanation levels', 'तीन व्याख्या स्तर')}</h2>
          <div className="mt-2 flex items-start gap-3">
            <svg viewBox="0 0 96 72" className="h-16 w-20 shrink-0 rounded-lg border border-line/50 bg-surface-2/70" role="img" aria-label={t('Diagram: three rising steps labelled Beginner, Student and Advanced', 'चित्र: तीन बढ़ते चरण — शुरुआती, विद्यार्थी, उन्नत')}>
              {[
                { x: 8, h: 18, c: '#8FB9B4' },
                { x: 36, h: 32, c: '#21867D' },
                { x: 64, h: 46, c: '#526BA5' },
              ].map((s, i) => (
                <g key={i}>
                  <rect x={s.x} y={62 - s.h} width="24" height={s.h} rx="3" fill={s.c} opacity="0.85" />
                  <circle cx={s.x + 12} cy={56 - s.h} r="3" fill={s.c} />
                </g>
              ))}
              <line x1="4" y1="64" x2="92" y2="64" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
            </svg>
            <dl className="min-w-0 space-y-1.5 text-[0.74rem] leading-snug">
              <div><dt className="inline font-semibold text-ink">{t('Beginner', 'शुरुआती')}</dt> <dd className="inline text-ink-soft">— {t('main idea first, everyday words.', 'पहले मुख्य विचार, रोज़मर्रा के शब्द।')}</dd></div>
              <div><dt className="inline font-semibold text-ink">{t('Student', 'विद्यार्थी')}</dt> <dd className="inline text-ink-soft">— {t('numbers, meaning and confidence.', 'संख्याएँ, अर्थ और भरोसा।')}</dd></div>
              <div><dt className="inline font-semibold text-ink">{t('Advanced', 'उन्नत')}</dt> <dd className="inline text-ink-soft">— {t('intervals, sample size and exact rule.', 'अंतराल, नमूना आकार और सटीक नियम।')}</dd></div>
            </dl>
          </div>
          <p className="mt-auto pt-3 text-[0.68rem] leading-relaxed text-ink-soft">
            {t('Change the level in Settings or above any Evidence result.', 'स्तर सेटिंग्स या हर साक्ष्य परिणाम के ऊपर बदलिए।')}
          </p>
        </article>

        <article className="card flex min-w-0 flex-col p-4">
          <h2 className="text-sm font-bold text-ink">{t('Four conclusions', 'चार निष्कर्ष')}</h2>
          <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full" role="img" aria-label={t('Spectrum from supported to insufficient data', 'समर्थित से अपर्याप्त डेटा तक पैमाना')}>
            <span className="flex-1 bg-[#21867D]" />
            <span className="flex-1 bg-[#A66B21]" />
            <span className="flex-1 bg-[#B44747]" />
            <span className="flex-1 bg-[#526474]" />
          </div>
          <ul className="mt-2.5 space-y-1.5 text-[0.72rem] leading-snug">
            {(Object.keys(CLASSIFICATION_META) as (keyof typeof CLASSIFICATION_META)[]).map((key) => (
              <li key={key} className="flex items-start gap-2">
                <ClassificationBadge classification={key} short />
                <span className="text-ink-soft">
                  {key === 'supported'
                    ? t('Passes sample-size and effect-size rules.', 'नमूना और प्रभाव नियम पूरे।')
                    : key === 'partially_supported'
                      ? t('Signal exists but misses a rule.', 'संकेत है पर एक नियम चूकता है।')
                      : key === 'not_supported'
                        ? t('Evidence points against the claim.', 'साक्ष्य दावे के विपरीत।')
                        : t('Missing or too little data to judge.', 'जाँच के लिए डेटा अनुपलब्ध या बहुत कम।')}
                </span>
              </li>
            ))}
          </ul>
          <Link to="/sources" className="btn btn-ghost btn-sm mt-auto self-start pt-2 !px-0">
            {t('Exact thresholds', 'सटीक सीमाएँ')} <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </article>

        <article className="card flex min-w-0 flex-col p-4">
          <h2 className="text-sm font-bold text-ink">{t('Reading a chart in five checks', 'चार्ट पढ़ने की पाँच जाँचें')}</h2>
          <div className="mt-2 flex items-start gap-3">
            <svg viewBox="0 0 96 72" className="h-16 w-20 shrink-0 rounded-lg border border-line/50 bg-surface-2/70" role="img" aria-label={t('Diagram: chart with axes, a fitted line and a gap for missing data', 'चित्र: अक्ष, ढली रेखा और अनुपलब्ध डेटा की रिक्ति वाला चार्ट')}>
              <line x1="12" y1="10" x2="12" y2="60" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
              <line x1="12" y1="60" x2="88" y2="60" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
              <polyline points="16,48 28,42 40,45" fill="none" stroke="#526BA5" strokeWidth="1.8" />
              <line x1="48" y1="16" x2="48" y2="58" stroke="#B44747" strokeWidth="1" strokeDasharray="2 3" />
              <polyline points="56,38 68,30 84,22" fill="none" stroke="#526BA5" strokeWidth="1.8" />
              <line x1="14" y1="46" x2="86" y2="20" stroke="#21867D" strokeWidth="1.6" strokeDasharray="4 3" />
            </svg>
            <ol className="min-w-0 list-decimal space-y-1 pl-4 text-[0.72rem] leading-snug text-ink-soft">
              <li>{t('Title, quantity, unit, time span.', 'शीर्षक, राशि, इकाई, अवधि।')}</li>
              <li>{t('Baseline if anomalies are shown.', 'विसंगति हो तो आधार।')}</li>
              <li>{t('Gaps mean missing data — not zero.', 'रिक्ति अनुपलब्ध डेटा है — शून्य नहीं।')}</li>
              <li>{t('Line is a summary, not a forecast.', 'रेखा सारांश है, भविष्यवाणी नहीं।')}</li>
              <li>{t('Ask what it cannot show.', 'पूछिए यह क्या नहीं दिखा सकता।')}</li>
            </ol>
          </div>
        </article>
      </section>

      {/* Glossary */}
      <section aria-labelledby="glossary-heading">
        <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="glossary-heading" className="flex items-center gap-2 text-base font-bold text-ink">
              <BookOpen size={17} className="text-accent" aria-hidden="true" />
              {t('Glossary', 'शब्दावली')}
            </h2>
            <p className="text-xs text-ink-soft">
              {t(`${GLOSSARY.length} terms · select a term to expand its definition`, `${GLOSSARY.length} शब्द · परिभाषा खोलने के लिए शब्द चुनिए`)}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
            <input
              type="search"
              className="input !py-1.5 !pl-9 text-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('Search terms…', 'शब्द खोजें…')}
              aria-label={t('Search glossary', 'शब्दावली खोजें')}
              data-testid="glossary-search"
            />
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={t('Filter by category', 'श्रेणी से छाँटें')}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={classNames('chip !py-1 text-xs', category === cat.id && 'chip-active')}
              aria-pressed={category === cat.id}
              onClick={() => setCategory(cat.id)}
              data-testid={`glossary-cat-${cat.id}`}
            >
              {t(cat.en, cat.hi)}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="surface-soft p-4 text-sm text-ink-soft">
            {t('No glossary term matches that search. Try a shorter word or clear the category filter.', 'उस खोज से कोई शब्द मेल नहीं खाता। छोटा शब्द आज़माइए या श्रेणी फ़िल्टर हटाइए।')}
          </p>
        ) : (
          <div className="grid items-start gap-2.5 lg:grid-cols-2" data-testid="glossary-list">
            {[filtered.filter((_, idx) => idx % 2 === 0), filtered.filter((_, idx) => idx % 2 === 1)].map((colEntries, colIdx) => (
              <ul key={colIdx} className="space-y-2.5">
                {colEntries.map((entry) => {
                  const open = openId === entry.id;
                  return (
                    <li key={entry.id} className={classNames('card min-w-0 overflow-hidden transition-shadow', open && 'ring-1 ring-accent/25')}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-3 px-3.5 py-3 text-left"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : entry.id)}
                    data-testid={`glossary-term-${entry.id}`}
                  >
                    <EntryDiagram entry={entry} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-snug text-ink">
                        {language === 'hi' && entry.termHi ? entry.termHi : entry.term}
                        {language === 'hi' && entry.termHi ? <span className="ml-2 text-xs font-medium text-ink-soft">{entry.term}</span> : null}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{entry.short}</span>
                    </span>
                    <span className="badge shrink-0 bg-surface-2 !px-2 !py-0.5 text-[0.6rem] text-ink-soft">
                      {t(CATEGORY_LABEL[entry.category].en, CATEGORY_LABEL[entry.category].hi)}
                    </span>
                  </button>
                  {open ? (
                    <div className="border-t border-line/60 px-3.5 pb-3.5 pt-2.5 text-[0.8rem] leading-relaxed">
                      <p className="text-ink-soft">{entry.body}</p>
                      {entry.formula ? (
                        <p className="mono inset-field mt-2 overflow-x-auto px-3 py-2 text-[0.74rem] text-ink">{entry.formula}</p>
                      ) : null}
                      {entry.relatedRoute ? (
                        <Link to={entry.relatedRoute} className="btn btn-secondary btn-sm mt-2.5">
                          {entry.relatedLabel ?? t('Explore this', 'इसे देखें')} <ArrowRight size={12} aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </li>
                  );
                })}
              </ul>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
