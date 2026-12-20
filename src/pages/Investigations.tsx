/** My Investigations — saved evidence reports with chart previews, notes, rename, reopen, export and print. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Database,
  Download,
  FlaskConical,
  NotebookPen,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Classification, SavedInvestigation } from '../types';
import { usePageTitle, useUi } from '../app/hooks';
import { useInvestigations } from '../app/store';
import { CLASSIFICATION_META, ClassificationBadge, EmptyState, Modal } from '../components/ui';
import { downloadText } from '../utils/download';
import { classNames, formatDateTimeUtc, slugify } from '../utils/format';

const KIND_LABEL: Record<SavedInvestigation['kind'], { en: string; hi: string }> = {
  evidence: { en: 'Evidence Engine', hi: 'साक्ष्य इंजन' },
  climate: { en: 'Climate Lab', hi: 'क्लाइमेट लैब' },
  compare: { en: 'Compare Studio', hi: 'तुलना स्टूडियो' },
  mission: { en: 'Mission', hi: 'मिशन' },
};

const CLASS_COLOR: Record<Classification, string> = {
  supported: '#21867D',
  partially_supported: '#A66B21',
  not_supported: '#B44747',
  insufficient_data: '#526474',
};

/** Rebuild a shareable in-app URL from a saved investigation's route and params. */
export function investigationUrl(item: Pick<SavedInvestigation, 'route' | 'params'>): string {
  const search = new URLSearchParams();
  // Put `q` first so the URL reads naturally.
  if (item.params.q !== undefined) search.set('q', String(item.params.q));
  for (const [key, value] of Object.entries(item.params)) {
    if (key === 'q') continue;
    if (value === undefined || value === null || value === false) continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${item.route}?${qs}` : item.route;
}

/** Build a tiny data-shaped preview from the saved numeric findings. */
function ReportPreview({ item, large = false }: { item: SavedInvestigation; large?: boolean }) {
  const { t } = useUi();
  const color = item.conclusion?.classification ? CLASS_COLOR[item.conclusion.classification] : '#526BA5';
  const numbers = item.findings
    .map((f) => {
      const match = f.value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      return match ? { label: f.label, value: Math.abs(Number(match[0])) } : null;
    })
    .filter((v): v is { label: string; value: number } => v !== null && Number.isFinite(v.value))
    .slice(0, 5);
  const max = numbers.length > 0 ? Math.max(...numbers.map((n) => n.value), 0.0001) : 1;
  const label = t(
    `Saved chart preview for ${item.title}: ${numbers.map((n) => n.label).join(', ') || 'no numeric findings'}`,
    `${item.title} की सहेजी चार्ट झलक: ${numbers.map((n) => n.label).join(', ') || 'कोई संख्यात्मक निष्कर्ष नहीं'}`,
  );

  if (numbers.length === 0) {
    return (
      <svg viewBox="0 0 160 64" className={large ? 'h-28 w-full' : 'h-12 w-full'} role="img" aria-label={label}>
        <rect width="160" height="64" rx="8" fill="rgba(82,107,165,0.08)" />
        <polyline points="10,46 34,38 58,42 82,28 106,32 130,20 150,24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 160 64" className={large ? 'h-28 w-full' : 'h-12 w-full'} role="img" aria-label={label}>
      <rect width="160" height="64" rx="8" fill="rgba(82,107,165,0.06)" />
      {numbers.map((n, i) => {
        const bw = 120 / Math.max(numbers.length, 1);
        const h = 8 + (n.value / max) * 38;
        return (
          <g key={`${n.label}-${i}`}>
            <rect x={14 + i * bw} y={56 - h} width={Math.min(bw - 6, 26)} height={h} rx="2.5" fill={i === 0 ? color : '#526BA5'} opacity={i === 0 ? 0.95 : 0.55} />
            <title>{n.label}</title>
          </g>
        );
      })}
      <line x1="10" y1="57" x2="150" y2="57" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
    </svg>
  );
}

export default function InvestigationsPage() {
  const { t, language } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const items = useInvestigations((s) => s.items);
  const updateNotes = useInvestigations((s) => s.updateNotes);
  const renameInvestigation = useInvestigations((s) => s.renameInvestigation);
  const removeInvestigation = useInvestigations((s) => s.removeInvestigation);
  const clearInvestigations = useInvestigations((s) => s.clearInvestigations);

  const [query, setQuery] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSaved, setNotesSaved] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  usePageTitle(t('My Investigations', 'मेरी जाँचें'));

  const sorted = useMemo(
    () => [...items].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((item) =>
      [item.title, item.question, item.conclusion?.statement ?? '', item.explanation ?? '', ...item.findings.map((f) => `${f.label} ${f.value}`)]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [sorted, query]);

  const activeId = searchParams.get('id');
  const active = filtered.find((i) => i.id === activeId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!active) {
      setNotesDraft('');
      setNotesSaved(false);
      setRenaming(false);
      return;
    }
    setNotesDraft(active.notes);
    setNotesSaved(false);
    setRenaming(false);
    setTitleDraft(active.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const select = (id: string) => {
    setSearchParams({ id }, { replace: true });
  };

  const onSaveNotes = () => {
    if (!active) return;
    updateNotes(active.id, notesDraft);
    setNotesSaved(true);
    window.setTimeout(() => setNotesSaved(false), 3000);
  };

  const onRename = () => {
    if (!active) return;
    const next = titleDraft.trim();
    if (next) renameInvestigation(active.id, next);
    setRenaming(false);
  };

  const onDelete = () => {
    if (!confirmDelete) return;
    removeInvestigation(confirmDelete);
    setConfirmDelete(null);
    if (active?.id === confirmDelete) setSearchParams({}, { replace: true });
  };

  const exportOne = (item: SavedInvestigation) => {
    const payload = {
      app: 'ASTRION — Earth & Space Observatory',
      exportedAt: new Date().toISOString(),
      note: 'Explanations are template sentences computed by a deterministic reasoning engine, not generated by an AI model.',
      investigation: { ...item, notes: item.id === active?.id ? notesDraft : item.notes },
    };
    downloadText(`astrion-investigation-${slugify(item.title)}.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  const exportAll = () => {
    const payload = {
      app: 'ASTRION — Earth & Space Observatory',
      exportedAt: new Date().toISOString(),
      note: 'Explanations are template sentences computed by a deterministic reasoning engine, not generated by an AI model.',
      investigations: sorted.map((item) => ({ ...item, notes: item.id === active?.id ? notesDraft : item.notes })),
    };
    downloadText('astrion-investigations.json', JSON.stringify(payload, null, 2), 'application/json');
  };

  const datasetsFor = (item: SavedInvestigation): string[] => {
    const labels = item.sources.map((s) => s.label);
    if (labels.length > 0) return [...new Set(labels)].slice(0, 4);
    if (item.kind === 'climate' || item.kind === 'evidence') return ['Open-Meteo ERA5 snapshot'];
    return ['NASA Exoplanet Archive PSCompPars'];
  };

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Research notebook', 'शोध नोटबुक')}</p>
          <h1 className="h-page text-ink">{t('My Investigations', 'मेरी जाँचें')}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {t('Saved reports with chart previews, findings, notes and exports.', 'सहेजी रिपोर्टें — चार्ट झलक, निष्कर्ष, नोट्स और निर्यात के साथ।')}
          </p>
        </div>
        {sorted.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportAll} data-testid="export-all-investigations">
              <Download size={14} aria-hidden="true" />
              {t('Export all (JSON)', 'सभी निर्यात करें (JSON)')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} aria-hidden="true" />
              {t('Clear all', 'सभी हटाएँ')}
            </button>
          </div>
        ) : null}
      </header>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<NotebookPen size={20} aria-hidden="true" />}
          title={t('No saved investigations yet', 'अभी कोई सहेजी गई जाँच नहीं')}
          description={t(
            'Run one of the six guided questions and choose “Save investigation”. Its computed findings, classification, limitations and a chart preview will appear here.',
            'छह निर्देशित प्रश्नों में से एक चलाइए और “जाँच सहेजें” चुनिए। उसके परिकलित निष्कर्ष, वर्गीकरण, सीमाएँ और चार्ट झलक यहाँ दिखेंगे।',
          )}
          action={
            <Link to="/evidence" className="btn btn-primary">
              <FlaskConical size={15} aria-hidden="true" />
              {t('Open Evidence Engine', 'साक्ष्य इंजन खोलें')}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          {/* Report list with chart previews */}
          <aside className="min-w-0 no-print">
            <div className="relative mb-2">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
              <input
                type="search"
                className="input !py-1.5 !pl-9 text-sm"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Search saved reports…', 'सहेजी रिपोर्टें खोजें…')}
                aria-label={t('Search saved investigations', 'सहेजी जाँचें खोजें')}
              />
            </div>
            <p className="mb-2 text-[0.7rem] text-ink-soft" data-testid="saved-count">
              {t(`${filtered.length} of ${sorted.length} saved reports`, `${sorted.length} में से ${filtered.length} सहेजी रिपोर्टें`)}
            </p>
            {filtered.length === 0 ? (
              <p className="surface-soft p-4 text-sm text-ink-soft">{t('No saved report matches that search.', 'उस खोज से कोई सहेजी रिपोर्ट मेल नहीं खाती।')}</p>
            ) : (
              <ul className="space-y-2">
                {filtered.map((item) => {
                  const meta = item.conclusion?.classification ? CLASSIFICATION_META[item.conclusion.classification] : null;
                  const isActive = active?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => select(item.id)}
                        aria-current={isActive ? 'true' : undefined}
                        data-testid={`saved-item-${item.id}`}
                        className={classNames(
                          'w-full overflow-hidden rounded-2xl border text-left transition-colors',
                          isActive
                            ? 'border-accent/45 bg-surface shadow-[var(--shadow-neu-inset)]'
                            : 'border-white/60 bg-surface/70 shadow-[var(--shadow-neu-sm)] hover:bg-surface',
                        )}
                      >
                        <div className="px-2.5 pt-2.5">
                          <ReportPreview item={item} />
                        </div>
                        <div className="px-3 pb-2.5 pt-2">
                          <span className="flex items-center justify-between gap-2 text-[0.6rem] font-semibold uppercase tracking-wide text-ink-soft">
                            <span>{t(KIND_LABEL[item.kind].en, KIND_LABEL[item.kind].hi)}</span>
                            <span className="mono normal-case tracking-normal">{formatDateTimeUtc(item.updatedAt)}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-[0.82rem] font-semibold text-ink">{item.title}</span>
                          <span className="mt-0.5 line-clamp-2 block text-[0.7rem] leading-snug text-ink-soft">{item.question}</span>
                          {meta ? (
                            <span className={classNames('badge mt-1.5 !px-2 !py-0.5 text-[0.62rem]', meta.tone)}>
                              {language === 'hi' ? meta.hiShort : meta.enShort}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Detail */}
          {active ? (
            <article className="card min-w-0 p-4 sm:p-5" data-testid="investigation-detail">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[0.64rem] font-semibold uppercase tracking-wide text-ink-soft">
                    {t('Saved report', 'सहेजी रिपोर्ट')} · {t(KIND_LABEL[active.kind].en, KIND_LABEL[active.kind].hi)}
                  </p>
                  {renaming ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <label htmlFor="rename-title" className="sr-only">
                        {t('Report title', 'रिपोर्ट शीर्षक')}
                      </label>
                      <input
                        id="rename-title"
                        className="input max-w-sm !py-1.5 text-sm"
                        value={titleDraft}
                        maxLength={120}
                        onChange={(event) => setTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') onRename();
                          if (event.key === 'Escape') setRenaming(false);
                        }}
                      />
                      <button type="button" className="btn btn-primary btn-sm" onClick={onRename} data-testid="save-rename">
                        <Check size={14} aria-hidden="true" /> {t('Save', 'सहेजें')}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRenaming(false)}>
                        <X size={14} aria-hidden="true" /> {t('Cancel', 'रद्द')}
                      </button>
                    </div>
                  ) : (
                    <h2 className="mt-0.5 flex flex-wrap items-center gap-2 text-xl font-bold leading-snug tracking-tight" data-testid="detail-title">
                      {active.title}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm no-print"
                        onClick={() => {
                          setTitleDraft(active.title);
                          setRenaming(true);
                        }}
                        aria-label={t('Rename report', 'रिपोर्ट का नाम बदलें')}
                        data-testid="rename-report"
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>
                    </h2>
                  )}
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{active.question}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 no-print">
                  <Link to={investigationUrl(active)} className="btn btn-primary btn-sm" data-testid="reopen-investigation">
                    <ArrowUpRight size={14} aria-hidden="true" />
                    {t('Reopen', 'फिर खोलें')}
                  </Link>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                    <Printer size={14} aria-hidden="true" />
                    {t('Print', 'प्रिंट')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportOne(active)} data-testid="export-investigation">
                    <Download size={14} aria-hidden="true" />
                    {t('Export JSON', 'JSON निर्यात')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm text-danger"
                    onClick={() => setConfirmDelete(active.id)}
                    aria-label={t('Delete this report', 'यह रिपोर्ट हटाएँ')}
                    data-testid="delete-investigation"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.68rem] text-ink-soft">
                <span>{t('Saved', 'सहेजा')}: {formatDateTimeUtc(active.createdAt)}</span>
                {active.updatedAt !== active.createdAt ? <span>· {t('Updated', 'अद्यतन')}: {formatDateTimeUtc(active.updatedAt)}</span> : null}
                {active.periodLabel ? <span className="badge bg-surface-2 !px-2 !py-0 text-[0.62rem]">{active.periodLabel}</span> : null}
                {active.units === 'hi' ? <span className="badge bg-surface-2 !px-2 !py-0 text-[0.62rem]">हिंदी</span> : null}
              </div>

              {/* Chart preview + conclusion */}
              <div className="mt-3.5 grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <div className="surface-soft min-w-0 p-3">
                  <p className="sci-label mb-1.5">{t('Chart preview from saved findings', 'सहेजे निष्कर्षों से चार्ट झलक')}</p>
                  <ReportPreview item={active} large />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {active.findings.slice(0, 4).map((f) => (
                      <span key={f.label} className="badge max-w-full truncate bg-surface !px-2 !py-0.5 text-[0.6rem] text-ink-soft" title={f.label}>
                        {f.label}
                      </span>
                    ))}
                  </div>
                </div>
                {active.conclusion ? (
                  <section className="surface-soft min-w-0 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="section-label !mb-0">{t('Conclusion', 'निष्कर्ष')}</span>
                      {active.conclusion.classification ? <ClassificationBadge classification={active.conclusion.classification} /> : null}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{active.conclusion.statement}</p>
                  </section>
                ) : null}
              </div>

              {/* Datasets & sources */}
              <section className="mt-4" aria-label={t('Datasets and sources', 'डेटासेट और स्रोत')}>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Database size={13} className="text-accent" aria-hidden="true" />
                  {t('Datasets & sources', 'डेटासेट और स्रोत')}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {datasetsFor(active).map((label) => (
                    <span key={label} className="badge max-w-full !whitespace-normal break-words bg-surface-2 text-left text-[0.64rem] text-ink-soft">{label}</span>
                  ))}
                </div>
                {active.sources.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.72rem]">
                    {active.sources.map((source) => (
                      <li key={source.url}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-2"
                        >
                          {source.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>

              {active.findings.length > 0 ? (
                <section className="mt-4">
                  <h3 className="section-label">{t('Computed findings', 'परिकलित निष्कर्ष')}</h3>
                  <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {active.findings.map((finding) => (
                      <div key={finding.label} className="inset-field min-w-0 px-3 py-2.5">
                        <dt className="text-[0.66rem] font-semibold uppercase tracking-wide text-ink-soft">{finding.label}</dt>
                        <dd className="mono mt-0.5 break-words text-[0.82rem] font-semibold text-ink">{finding.value}</dd>
                        {finding.hint ? <dd className="mt-0.5 text-[0.66rem] leading-snug text-ink-soft">{finding.hint}</dd> : null}
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}

              {active.explanation ? (
                <details className="mt-4 rounded-xl border border-line/55 bg-surface-2/40 px-3.5 py-2.5" open>
                  <summary className="cursor-pointer text-xs font-semibold text-ink">{t('Explanation at save time', 'सहेजते समय की व्याख्या')}</summary>
                  <div className="mt-2 space-y-2 text-[0.8rem] leading-relaxed text-ink">
                    {active.explanation.split(/\n\n+/).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                </details>
              ) : null}

              {active.limitations.length > 0 ? (
                <details className="mt-2.5 rounded-xl border border-line/55 bg-surface-2/40 px-3.5 py-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-ink">
                    {t('Missing information and limitations', 'अनुपलब्ध जानकारी और सीमाएँ')} ({active.limitations.length})
                  </summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-soft">
                    {active.limitations.map((limit, i) => (
                      <li key={i}>{limit}</li>
                    ))}
                  </ul>
                </details>
              ) : null}

              {/* Notes */}
              <section className="mt-4 rounded-2xl border border-line/60 bg-surface p-3.5 no-print">
                <label htmlFor="investigation-notes" className="section-label flex items-center gap-1.5">
                  <NotebookPen size={13} aria-hidden="true" />
                  {t('Your notes', 'आपके नोट्स')}
                </label>
                <textarea
                  id="investigation-notes"
                  className="input min-h-[6rem] w-full resize-y text-sm"
                  value={notesDraft}
                  onChange={(event) => {
                    setNotesDraft(event.target.value);
                    setNotesSaved(false);
                  }}
                  placeholder={t('What did you notice? What would you check next?', 'आपने क्या देखा? आगे क्या जाँचेंगे?')}
                  data-testid="investigation-notes"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={onSaveNotes}
                    disabled={notesDraft === active.notes}
                    data-testid="save-notes"
                  >
                    {t('Save notes', 'नोट्स सहेजें')}
                  </button>
                  {notesSaved ? (
                    <span className="text-xs text-accent-strong" role="status" data-testid="notes-saved">
                      {t('Notes saved.', 'नोट्स सहेजे गए।')}
                    </span>
                  ) : notesDraft !== active.notes ? (
                    <span className="text-[0.7rem] text-ink-soft">{t('Unsaved changes', 'बिना सहेजे बदलाव')}</span>
                  ) : active.notes ? (
                    <span className="text-[0.7rem] text-ink-soft">{t('Saved', 'सहेजे गए')}</span>
                  ) : null}
                </div>
              </section>

              <p className="mt-3 text-[0.68rem] leading-relaxed text-ink-soft">
                {t(
                  'Reports keep the numbers computed when you saved them. Reopening recomputes with the current snapshot.',
                  'रिपोर्टें सहेजते समय की संख्याएँ रखती हैं। फिर खोलने पर वर्तमान स्नैपशॉट से पुनर्गणना होती है।',
                )}
              </p>
            </article>
          ) : (
            <div className="card p-6 text-sm text-ink-soft">
              <BookOpen size={18} className="mb-2 text-ink-soft" aria-hidden="true" />
              {t('Select a saved report from the list to view it.', 'देखने के लिए सूची से एक सहेजी रिपोर्ट चुनिए।')}
            </div>
          )}
        </div>
      )}

      {/* Delete one */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={t('Delete this report?', 'यह रिपोर्ट हटाएँ?')}
        footer={
          <>
            <button type="button" className="btn btn-danger" onClick={onDelete} data-testid="confirm-delete">
              <Trash2 size={15} aria-hidden="true" />
              {t('Delete report', 'रिपोर्ट हटाएँ')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>
              {t('Cancel', 'रद्द')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-soft">
          {t(
            'The saved findings, explanation and notes will be removed from this browser. Export as JSON first if you want a copy.',
            'सहेजे निष्कर्ष, व्याख्या और नोट्स इस ब्राउज़र से हट जाएँगे। प्रति चाहिए तो पहले JSON निर्यात कीजिए।',
          )}
        </p>
      </Modal>

      {/* Clear all */}
      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t('Clear all saved investigations?', 'सभी सहेजी जाँचें हटाएँ?')}
        footer={
          <>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                clearInvestigations();
                setConfirmClear(false);
                setSearchParams({}, { replace: true });
              }}
              data-testid="confirm-clear-all"
            >
              <Trash2 size={15} aria-hidden="true" />
              {t('Clear all reports', 'सभी रिपोर्टें हटाएँ')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmClear(false)}>
              {t('Cancel', 'रद्द')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-soft">
          {t(
            `This removes all ${sorted.length} saved reports and their notes from this browser. Mission progress and preferences are not affected.`,
            `यह इस ब्राउज़र से सभी ${sorted.length} सहेजी रिपोर्टें और उनके नोट्स हटा देता है। मिशन प्रगति और प्राथमिकताएँ अप्रभावित रहती हैं।`,
          )}
        </p>
      </Modal>
    </div>
  );
}
