/** Missions — five guided investigations with locally saved hypothesis, steps and answer notes. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  Compass,
  Lightbulb,
  NotebookPen,
  Printer,
  RotateCcw,
  Save,
} from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';
import { useActivity } from '../app/store';
import { MISSIONS, MISSION_BY_ID } from '../data/missions';
import type { Mission } from '../data/missions';
import { classNames, formatDateTimeUtc } from '../utils/format';

/* ------------------------------ Cover artwork ----------------------------- */

function MissionCover({ id, compact = false }: { id: string; compact?: boolean }) {
  const { t } = useUi();
  const label =
    id === 'warming-detective'
      ? t('Illustration: climate stripes over a city skyline', 'चित्रण: शहर की क्षितिज रेखा पर जलवायु पट्टियाँ')
      : id === 'rainfall-duel'
        ? t('Illustration: monsoon rain over two city columns', 'चित्रण: दो शहर स्तंभों पर मानसून वर्षा')
        : id === 'baseline-shift'
          ? t('Illustration: annual curve with a moving dashed reference line', 'चित्रण: गतिशील बिंदुदार संदर्भ रेखा के साथ वार्षिक वक्र')
          : id === 'earth-sized-not-earth-like'
            ? t('Illustration: planets of different sizes with Earth for reference', 'चित्रण: पृथ्वी संदर्भ के साथ भिन्न आकार के ग्रह')
            : t('Illustration: seven planets on concentric orbits around a cool star', 'चित्रण: ठंडे तारे के चारों ओर सात ग्रहों की संकेंद्रित कक्षाएँ');
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" className={classNames('block w-full', compact ? 'h-full' : 'h-28 sm:h-32')} role="img" aria-label={label}>
      {id === 'warming-detective' ? (
        <>
          <rect width="320" height="120" fill="#0A1A2A" />
          {Array.from({ length: 32 }).map((_, i) => {
            const f = i / 31;
            const r = Math.round(40 + f * 150);
            const g = Math.round(120 - f * 40);
            const b = Math.round(130 - f * 70);
            return <rect key={i} x={i * 10} y="0" width="10" height="120" fill={`rgb(${r},${g},${b})`} opacity={0.85} />;
          })}
          <path d="M0 104 L28 104 L28 88 L44 88 L44 96 L68 96 L68 78 L86 78 L86 92 L112 92 L112 70 L130 70 L130 88 L160 88 L160 64 L178 64 L178 84 L206 84 L206 72 L226 72 L226 94 L258 94 L258 80 L282 80 L282 98 L320 98 L320 120 L0 120 Z" fill="#06101B" opacity="0.88" />
          <circle cx="244" cy="34" r="14" fill="#F4B860" opacity="0.85" />
        </>
      ) : id === 'rainfall-duel' ? (
        <>
          <rect width="320" height="120" fill="#0B2430" />
          <circle cx="255" cy="26" r="52" fill="#1B4B56" opacity="0.5" />
          <path d="M38 48 Q52 24 82 30 Q100 12 128 28 Q150 24 160 46 Q158 60 140 60 L58 60 Q36 60 38 48 Z" fill="#2C5E6B" opacity="0.85" />
          {Array.from({ length: 36 }).map((_, i) => (
            <line key={i} x1={24 + ((i * 47) % 280)} y1={54 + (i % 5) * 7} x2={18 + ((i * 47) % 280)} y2={72 + (i % 5) * 7} stroke="#8FD0D6" strokeWidth="1.4" opacity={0.3 + (i % 4) * 0.12} />
          ))}
          <rect x="70" y="78" width="34" height="42" rx="3" fill="#57B4A8" />
          <rect x="124" y="64" width="34" height="56" rx="3" fill="#D7A85B" />
          <rect x="214" y="84" width="40" height="36" rx="3" fill="#3E6C9B" />
        </>
      ) : id === 'baseline-shift' ? (
        <>
          <rect width="320" height="120" fill="#0D1725" />
          {[20, 50, 80, 110].map((y) => (
            <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="#24364A" strokeWidth="1" />
          ))}
          <path d="M8 92 C42 86 58 78 88 80 C118 82 138 68 166 66 C198 64 224 50 250 44 C272 39 296 34 314 28" fill="none" stroke="#608CD7" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="0" y1="78" x2="320" y2="78" stroke="#86BCF7" strokeWidth="2" strokeDasharray="7 5" />
          <line x1="0" y1="58" x2="320" y2="58" stroke="#EDAA4C" strokeWidth="1.4" strokeDasharray="3 5" opacity="0.7" />
          {[30, 76, 128, 176, 230, 284].map((x, i) => (
            <circle key={x} cx={x} cy={86 - i * 9} r="3.4" fill="#8CC8F0" />
          ))}
        </>
      ) : id === 'earth-sized-not-earth-like' ? (
        <>
          <rect width="320" height="120" fill="#0A1322" />
          <circle cx="270" cy="96" r="86" fill="#13263E" opacity="0.6" />
          {[
            { cx: 46, cy: 58, r: 18, c: '#D7A85B' },
            { cx: 104, cy: 46, r: 30, c: '#C77B54' },
            { cx: 166, cy: 66, r: 22, c: '#57A8A0' },
            { cx: 222, cy: 42, r: 16, c: '#8E9FD0' },
            { cx: 276, cy: 72, r: 26, c: '#6B8F6E' },
          ].map((p) => (
            <circle key={p.cx} cx={p.cx} cy={p.cy} r={p.r} fill={p.c} opacity="0.88" />
          ))}
          <circle cx="166" cy="66" r="29" fill="none" stroke="#F1F5F9" strokeWidth="1.4" strokeDasharray="4 4" />
          <circle cx="120" cy="98" r="8" fill="#4D8FD0" />
          <circle cx="120" cy="98" r="11" fill="none" stroke="#DCEAF6" strokeWidth="1" opacity="0.7" />
        </>
      ) : (
        <>
          <rect width="320" height="120" fill="#081120" />
          <circle cx="160" cy="60" r="20" fill="#EDAA4C" opacity="0.85" />
          <circle cx="160" cy="60" r="34" fill="#EDAA4C" opacity="0.12" />
          {[26, 40, 54, 68, 82, 96, 110].map((rx) => (
            <ellipse key={rx} cx="160" cy="60" rx={rx} ry={rx * 0.46} fill="none" stroke="#2E4A6A" strokeWidth="1.2" />
          ))}
          {[
            [178, 48, 4],
            [196, 60, 4],
            [214, 71, 4],
            [238, 54, 5],
            [258, 76, 4],
            [282, 44, 4],
            [300, 78, 4],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 ? '#86BCF7' : '#8FB4E8'} />
          ))}
        </>
      )}
    </svg>
  );
}

/* --------------------------------- Page ---------------------------------- */

const PHASES = [
  { id: 'predict', en: 'Predict', hi: 'अनुमान' },
  { id: 'explore', en: 'Explore', hi: 'अन्वेषण' },
  { id: 'analyse', en: 'Analyse', hi: 'विश्लेषण' },
  { id: 'conclude', en: 'Conclude', hi: 'निष्कर्ष' },
] as const;

type PhaseId = (typeof PHASES)[number]['id'];

function phaseSteps(mission: Mission, phase: PhaseId) {
  if (phase === 'explore') return mission.steps.slice(0, 2);
  if (phase === 'analyse') return mission.steps.slice(2);
  return [];
}

export default function MissionsPage() {
  const { t, language } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const missions = useActivity((s) => s.missions);
  const saveMissionDraft = useActivity((s) => s.saveMissionDraft);
  const completeMission = useActivity((s) => s.completeMission);
  const reopenMission = useActivity((s) => s.reopenMission);
  const resetMissions = useActivity((s) => s.resetMissions);

  usePageTitle(t('Missions', 'मिशन'));

  const rawM = searchParams.get('m');
  const activeId = rawM && MISSION_BY_ID[rawM] ? rawM : MISSIONS[0].id;
  const mission = MISSION_BY_ID[activeId];

  const [hypothesis, setHypothesis] = useState('');
  const [answer, setAnswer] = useState('');
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [phase, setPhase] = useState<PhaseId>('predict');

  const progress = missions[activeId];
  const done = useMemo(() => new Set(progress?.stepsDone ?? []), [progress]);

  useEffect(() => {
    setHypothesis(progress?.hypothesis ?? '');
    setAnswer(progress?.answer ?? '');
    setSaveNote(null);
    setPhase('predict');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const selectMission = (id: string) => {
    setSearchParams({ m: id }, { replace: true });
  };

  const toggleStep = (stepId: string) => {
    const next = new Set(done);
    if (next.has(stepId)) next.delete(stepId);
    else next.add(stepId);
    saveMissionDraft(activeId, { stepsDone: [...next] });
  };

  const onSaveDraft = () => {
    saveMissionDraft(activeId, { hypothesis, answer });
    setSaveNote(t('Draft saved.', 'ड्राफ़्ट सहेजा गया।'));
  };

  const onComplete = () => {
    saveMissionDraft(activeId, { hypothesis, answer });
    completeMission(activeId);
    setSaveNote(t('Mission marked complete. You can reopen it or keep editing.', 'मिशन पूर्ण चिह्नित। आप इसे फिर खोल सकते हैं या संपादित कर सकते हैं।'));
  };

  const onReopen = () => {
    reopenMission(activeId);
    setSaveNote(t('Mission reopened.', 'मिशन फिर खोला गया।'));
  };

  const stepsDoneCount = mission.steps.filter((s) => done.has(s.id)).length;
  const canComplete = answer.trim().length >= 20;
  const completedCount = MISSIONS.filter((m) => missions[m.id]?.completed).length;

  const resetCurrent = () => {
    reopenMission(activeId);
    saveMissionDraft(activeId, { hypothesis: '', answer: '', stepsDone: [] });
    setHypothesis('');
    setAnswer('');
    setSaveNote(t('Draft cleared.', 'ड्राफ़्ट साफ़ किया गया।'));
  };

  const exploreSteps = phaseSteps(mission, 'explore');
  const analyseSteps = phaseSteps(mission, 'analyse');
  const phaseDone: Record<PhaseId, boolean> = {
    predict: hypothesis.trim().length > 0,
    explore: exploreSteps.length > 0 && exploreSteps.every((s) => done.has(s.id)),
    analyse: analyseSteps.length > 0 && analyseSteps.every((s) => done.has(s.id)),
    conclude: Boolean(progress?.completed),
  };
  const phaseHint: Record<PhaseId, { en: string; hi: string }> = {
    predict: { en: 'Write your hypothesis in the notebook. What do you expect, and why?', hi: 'नोटबुक में अपनी परिकल्पना लिखिए। आप क्या अपेक्षा करते हैं, और क्यों?' },
    explore: { en: 'Open the real data views and check the first clues.', hi: 'वास्तविक डेटा दृश्य खोलिए और पहले सुराग जाँचिए।' },
    analyse: { en: 'Compare values, check uncertainty and note what the data cannot say.', hi: 'मान तुलना कीजिए, अनिश्चितता देखिए और लिखिए कि डेटा क्या नहीं बता सकता।' },
    conclude: { en: 'Write an evidence-based answer in the notebook, then mark the mission complete.', hi: 'नोटबुक में साक्ष्य-आधारित उत्तर लिखिए, फिर मिशन पूर्ण चिह्नित कीजिए।' },
  };

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Guided investigations', 'निर्देशित जाँचें')}</p>
          <h1 className="h-page text-ink">{t('Learning Missions', 'सीखने के मिशन')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5">
            <span className="mono text-xs font-semibold text-accent-strong">
              {completedCount}/{MISSIONS.length}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={MISSIONS.length} aria-valuenow={completedCount} aria-label={t('Missions completed', 'पूर्ण मिशन')}>
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(completedCount / MISSIONS.length) * 100}%` }} />
            </div>
          </div>
          {completedCount > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm(t('Reset progress for all missions? This cannot be undone.', 'सभी मिशनों की प्रगति रीसेट करें? इसे वापस नहीं किया जा सकता।'))) {
                  resetMissions();
                  setSaveNote(t('All mission progress was reset.', 'सभी मिशन प्रगति रीसेट हुई।'));
                }
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {t('Reset all', 'सभी रीसेट करें')}
            </button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Compact mission selector */}
        <nav aria-label={t('Mission list', 'मिशन सूची')} className="space-y-2 no-print">
          {MISSIONS.map((m) => {
            const p = missions[m.id];
            const active = m.id === activeId;
            const status = p?.completed ? t('Completed', 'पूर्ण') : p && (p.hypothesis || p.answer || p.stepsDone.length > 0) ? t('In progress', 'प्रगति में') : t('Not started', 'शुरू नहीं');
            const pct = m.steps.length > 0 ? Math.round((p?.stepsDone.length ?? 0) / m.steps.length * 100) : 0;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMission(m.id)}
                aria-current={active ? 'true' : undefined}
                data-testid={`mission-${m.id}`}
                className={classNames(
                  'flex w-full items-center gap-3 overflow-hidden rounded-2xl border p-2 text-left transition-colors',
                  active ? 'border-accent/50 bg-surface shadow-[var(--shadow-neu-inset)]' : 'border-white/60 bg-surface/70 shadow-[var(--shadow-neu-sm)] hover:bg-surface',
                )}
              >
                <span className="h-14 w-16 shrink-0 overflow-hidden rounded-xl" aria-hidden="true">
                  <MissionCover id={m.id} compact />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.82rem] font-semibold leading-snug text-ink">{language === 'hi' ? m.titleHi : m.title}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[0.66rem] text-ink-soft">
                    {p?.completed ? <CheckCircle2 size={11} className="text-accent" aria-hidden="true" /> : m.kind === 'climate' ? <Compass size={11} aria-hidden="true" /> : <Circle size={11} aria-hidden="true" />}
                    {status} · {pct}%
                  </span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <span className={classNames('block h-full rounded-full', p?.completed ? 'bg-accent' : 'bg-accent-2')} style={{ width: `${pct}%` }} />
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Active mission */}
        <article className="card min-w-0 overflow-hidden p-0" aria-labelledby="mission-title" data-testid="mission-detail">
          <div className="relative overflow-hidden">
            <MissionCover id={mission.id} />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,12,20,0.88)_0%,rgba(6,12,20,0.55)_55%,rgba(6,12,20,0.18)_100%)]" aria-hidden="true" />
            <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge border border-white/15 bg-white/10 text-[0.64rem] text-white/85">
                  <Clock size={11} aria-hidden="true" /> {mission.minutes} {t('min', 'मिनट')}
                </span>
                <span className="badge border border-white/15 bg-white/10 text-[0.64rem] text-white/85">
                  {mission.kind === 'climate' ? t('Climate', 'जलवायु') : t('Space', 'अंतरिक्ष')}
                </span>
                {progress?.completed ? (
                  <span className="badge bg-success-soft text-[0.64rem] text-success-ink">
                    <CheckCircle2 size={11} aria-hidden="true" /> {t('Completed', 'पूर्ण')}
                    {progress.completedAt ? ` · ${formatDateTimeUtc(progress.completedAt)}` : ''}
                  </span>
                ) : progress && (progress.hypothesis || progress.answer || progress.stepsDone.length > 0) ? (
                  <span className="badge bg-warn-soft text-[0.64rem] text-warn-ink">
                    <Compass size={11} aria-hidden="true" /> {t('In progress', 'प्रगति में')}
                  </span>
                ) : (
                  <span className="badge border border-white/15 bg-white/10 text-[0.64rem] text-white/80">{t('Not started', 'शुरू नहीं')}</span>
                )}
              </div>
              <h2 id="mission-title" className="mt-1.5 text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl">
                {language === 'hi' ? mission.titleHi : mission.title}
              </h2>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-white/75 sm:text-sm">{language === 'hi' ? mission.subtitleHi : mission.subtitle}</p>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {/* Phase stepper */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('Mission phases', 'मिशन चरण')}>
              {PHASES.map((p, index) => {
                const active = p.id === phase;
                const complete = phaseDone[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPhase(p.id)}
                    className={classNames(
                      'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                      active
                        ? 'border-accent/55 bg-surface text-ink shadow-[var(--shadow-neu-inset)]'
                        : complete
                          ? 'border-accent/25 bg-success-soft/50 text-ink-soft hover:text-ink'
                          : 'border-line/60 bg-surface/60 text-ink-soft hover:text-ink',
                    )}
                  >
                    <span className={classNames('mono flex h-4 w-4 items-center justify-center rounded-full text-[0.6rem] font-bold', complete ? 'bg-accent text-white' : active ? 'bg-ink text-white' : 'bg-surface-2 text-ink-soft')}>
                      {complete ? <Check size={10} aria-hidden="true" /> : index + 1}
                    </span>
                    {t(p.en, p.hi)}
                    {index < PHASES.length - 1 ? <ChevronRight size={12} aria-hidden="true" className="text-ink-soft/50" /> : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
              {/* Active phase */}
              <section aria-label={t('Current phase', 'वर्तमान चरण')} className="min-w-0">
                <div className="surface-soft p-3.5">
                  <div className="flex items-start gap-2">
                    <Lightbulb size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-ink">
                        {t(PHASES.find((p) => p.id === phase)!.en, PHASES.find((p) => p.id === phase)!.hi)}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t(phaseHint[phase].en, phaseHint[phase].hi)}</p>
                    </div>
                  </div>

                  {phase === 'predict' ? (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-sm leading-relaxed text-ink">{language === 'hi' ? mission.hypothesisPromptHi : mission.hypothesisPrompt}</p>
                      <p className="inset-field px-3 py-2 text-xs leading-relaxed text-ink-soft">
                        {t('Type your hypothesis in the notebook panel. It is saved only in this browser.', 'अपनी परिकल्पना नोटबुक पैनल में लिखिए। यह केवल इसी ब्राउज़र में सहेजी जाती है।')}
                      </p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setPhase('explore')}>
                        {t('Next: Explore', 'अगला: अन्वेषण')}
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}

                  {phase === 'explore' || phase === 'analyse' ? (
                    <ol className="mt-3 space-y-2">
                      {(phase === 'explore' ? exploreSteps : analyseSteps).map((step, index) => {
                        const checked = done.has(step.id);
                        return (
                          <li key={step.id} className={classNames('rounded-xl border px-3 py-2.5 text-sm', checked ? 'border-accent/35 bg-success-soft/50' : 'border-line/60 bg-surface')}>
                            <label className="flex cursor-pointer items-start gap-2.5">
                              <input type="checkbox" className="check mt-0.5" checked={checked} onChange={() => toggleStep(step.id)} />
                              <span className="min-w-0">
                                <span className="mono mr-1.5 text-xs font-semibold text-ink-soft">{phase === 'explore' ? index + 1 : index + 3}.</span>
                                <span className={checked ? 'text-ink-soft' : 'text-ink'}>{language === 'hi' ? step.textHi : step.text}</span>
                              </span>
                            </label>
                            {step.route ? (
                              <Link to={step.route} className="btn btn-secondary btn-sm mt-2 ml-6 no-print">
                                {language === 'hi' ? step.routeLabelHi ?? step.routeLabel : step.routeLabel}
                                <ArrowRight size={13} aria-hidden="true" />
                              </Link>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  ) : null}

                  {phase === 'conclude' ? (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-sm leading-relaxed text-ink">{language === 'hi' ? mission.answerPromptHi : mission.answerPrompt}</p>
                      <ul className="space-y-1 text-xs leading-relaxed text-ink-soft">
                        <li className="flex gap-1.5"><Check size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t('Cite at least one number from a real result.', 'किसी वास्तविक परिणाम की कम से कम एक संख्या बताइए।')}</li>
                        <li className="flex gap-1.5"><Check size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t('State the classification or comparison clearly.', 'वर्गीकरण या तुलना स्पष्ट लिखिए।')}</li>
                        <li className="flex gap-1.5"><Check size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t('Name one thing the data cannot tell you.', 'एक बात लिखिए जो डेटा नहीं बता सकता।')}</li>
                      </ul>
                      <p className="text-xs leading-relaxed text-ink-soft">{language === 'hi' ? mission.tipHi : mission.tip}</p>
                    </div>
                  ) : null}
                </div>

                {/* Graphic for this phase */}
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="overflow-hidden rounded-2xl border border-line/60">
                    <MissionCover id={mission.id} />
                  </div>
                  <div className="surface-soft flex flex-col justify-between p-3.5">
                    <div>
                      <p className="sci-label">{t('Progress', 'प्रगति')}</p>
                      <p className="mono mt-1 text-2xl font-semibold text-ink">
                        {stepsDoneCount}/{mission.steps.length}
                      </p>
                      <p className="text-xs text-ink-soft">{t('investigation steps checked', 'जाँच चरण जाँचे गए')}</p>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                      {t(
                        'Predict → Explore → Analyse → Conclude. You can switch phases at any time; your notes stay in the notebook.',
                        'अनुमान → अन्वेषण → विश्लेषण → निष्कर्ष। आप कभी भी चरण बदल सकते हैं; आपके नोट्स नोटबुक में रहते हैं।',
                      )}
                    </p>
                  </div>
                </div>
              </section>

              {/* Collapsible notebook */}
              <details open className="surface-soft group min-w-0 p-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-ink">
                  <span className="flex items-center gap-2">
                    <NotebookPen size={15} className="text-accent" aria-hidden="true" />
                    {t('Notebook', 'नोटबुक')}
                  </span>
                  <ChevronRight size={15} aria-hidden="true" className="text-ink-soft transition-transform group-open:rotate-90" />
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <label htmlFor="mission-hypothesis" className="block text-xs font-semibold leading-snug text-ink">
                      {t('Hypothesis — before you look', 'परिकल्पना — देखने से पहले')}
                    </label>
                    <textarea
                      id="mission-hypothesis"
                      className="input mt-1.5 min-h-[4.5rem] w-full resize-y text-sm"
                      value={hypothesis}
                      onChange={(event) => setHypothesis(event.target.value)}
                      placeholder={language === 'hi' ? mission.hypothesisPlaceholderHi : mission.hypothesisPlaceholder}
                    />
                  </div>
                  <div>
                    <label htmlFor="mission-answer" className="block text-xs font-semibold leading-snug text-ink">
                      {t('Evidence-based answer', 'साक्ष्य-आधारित उत्तर')}
                    </label>
                    <textarea
                      id="mission-answer"
                      className="input mt-1.5 min-h-[7rem] w-full resize-y text-sm"
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      placeholder={language === 'hi' ? mission.answerPlaceholderHi : mission.answerPlaceholder}
                      data-testid="mission-answer"
                    />
                    <p className="mt-1 text-[0.68rem] text-ink-soft">
                      {answer.trim().length < 20
                        ? t(`At least 20 characters to complete (${answer.trim().length}/20).`, `पूर्ण करने के लिए कम से कम 20 अक्षर (${answer.trim().length}/20)।`)
                        : t('Ready to mark complete.', 'पूर्ण चिह्नित करने के लिए तैयार।')}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 no-print">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onSaveDraft} data-testid="save-mission-draft">
                      <Save size={14} aria-hidden="true" />
                      {t('Save draft', 'ड्राफ़्ट सहेजें')}
                    </button>
                    {progress?.completed ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={onReopen}>
                        <Circle size={14} aria-hidden="true" />
                        {t('Reopen mission', 'मिशन फिर खोलें')}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onComplete} disabled={!canComplete} data-testid="complete-mission">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {t('Mark complete', 'पूर्ण चिह्नित करें')}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
                      <Printer size={13} aria-hidden="true" />
                      {t('Print', 'प्रिंट')}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={resetCurrent}>
                      <RotateCcw size={13} aria-hidden="true" />
                      {t('Clear draft', 'ड्राफ़्ट साफ़ करें')}
                    </button>
                  </div>
                  {saveNote ? (
                    <p className="text-xs font-medium text-accent-strong" role="status" data-testid="mission-status">
                      {saveNote}
                    </p>
                  ) : null}
                  {progress?.completed && progress.answer ? (
                    <div className="rounded-xl border border-accent/30 bg-success-soft p-3">
                      <p className="text-[0.64rem] font-semibold uppercase tracking-wide text-success-ink">{t('Your recorded answer', 'आपका दर्ज उत्तर')}</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink">{progress.answer}</p>
                    </div>
                  ) : null}
                </div>
              </details>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

/* Keep the Mission type referenced for documentation tooling. */
export type { Mission };
