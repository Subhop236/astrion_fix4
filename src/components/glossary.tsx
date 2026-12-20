/** Inline glossary terms with an accessible definition dialog. */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { GLOSSARY_BY_ID } from '../data/glossary';
import { Modal } from './ui';
import { useUi } from '../app/hooks';

interface GlossaryContextValue {
  openTerm: (id: string) => void;
}

const GlossaryContext = createContext<GlossaryContextValue | null>(null);

const CATEGORY_LABEL: Record<string, { en: string; hi: string }> = {
  climate: { en: 'Climate', hi: 'जलवायु' },
  space: { en: 'Space', hi: 'अंतरिक्ष' },
  statistics: { en: 'Statistics', hi: 'सांख्यिकी' },
  'scientific-method': { en: 'Scientific method', hi: 'वैज्ञानिक विधि' },
};

export function GlossaryProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const { t } = useUi();
  const openTerm = useCallback((id: string) => setActiveId(id), []);
  const value = useMemo(() => ({ openTerm }), [openTerm]);
  const entry = activeId ? GLOSSARY_BY_ID[activeId] : undefined;

  return (
    <GlossaryContext.Provider value={value}>
      {children}
      <Modal
        open={Boolean(entry)}
        onClose={() => setActiveId(null)}
        title={
          entry ? (
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span>{entry.term}</span>
              {entry.termHi ? <span className="text-sm font-medium text-ink-soft">· {entry.termHi}</span> : null}
            </span>
          ) : (
            ''
          )
        }
        footer={
          entry?.relatedRoute ? (
            <Link to={entry.relatedRoute} className="btn btn-primary btn-sm" onClick={() => setActiveId(null)}>
              {t('Explore this', 'इसे देखें')} →
            </Link>
          ) : (
            <Link to="/learn" className="btn btn-secondary btn-sm" onClick={() => setActiveId(null)}>
              <BookOpen size={14} aria-hidden="true" />
              {t('Open glossary', 'शब्दावली खोलें')}
            </Link>
          )
        }
      >
        {entry ? (
          <div className="space-y-3 text-sm leading-relaxed">
            <span className="badge bg-surface-2 text-ink-soft">
              {t(CATEGORY_LABEL[entry.category].en, CATEGORY_LABEL[entry.category].hi)}
            </span>
            <p className="font-medium text-ink">{entry.short}</p>
            <p className="text-ink-soft">{entry.body}</p>
            {entry.formula ? (
              <p className="mono inset-field overflow-x-auto px-3 py-2 text-[0.8rem] text-ink">{entry.formula}</p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </GlossaryContext.Provider>
  );
}

/** A dotted-underlined term that opens the glossary dialog when clicked. */
export function GlossaryTerm({ id, children }: { id: string; children?: ReactNode }) {
  const context = useContext(GlossaryContext);
  const entry = GLOSSARY_BY_ID[id];
  if (!context || !entry) return <>{children ?? entry?.term ?? id}</>;
  return (
    <button
      type="button"
      className="inline cursor-help rounded-sm border-b border-dotted border-accent-2/70 font-medium text-inherit underline-offset-2 hover:text-accent-2-strong"
      onClick={() => context.openTerm(id)}
      aria-label={`Glossary: ${entry.term}`}
    >
      {children ?? entry.term}
    </button>
  );
}
