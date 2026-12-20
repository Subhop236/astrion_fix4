/** Small shared UI primitives: states, badges, callouts, modal, page header. */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CircleHelp,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  Scale,
  X,
} from 'lucide-react';
import type { Classification } from '../types';
import { classNames } from '../utils/format';
import { useUi } from '../app/hooks';

/* ----------------------------- Page header ------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? <p className="section-label mb-1.5">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-[0.95rem]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div> : null}
    </header>
  );
}

/* --------------------------- Classification ------------------------------ */

export const CLASSIFICATION_META: Record<
  Classification,
  { en: string; hi: string; enShort: string; hiShort: string; tone: string; icon: typeof ShieldCheck }
> = {
  supported: {
    en: 'Supported by the selected evidence',
    hi: 'चयनित साक्ष्यों से समर्थित',
    enShort: 'Supported',
    hiShort: 'समर्थित',
    tone: 'bg-success-soft text-success-ink',
    icon: ShieldCheck,
  },
  partially_supported: {
    en: 'Partially supported',
    hi: 'आंशिक रूप से समर्थित',
    enShort: 'Partially supported',
    hiShort: 'आंशिक रूप से समर्थित',
    tone: 'bg-warn-soft text-warn-ink',
    icon: Scale,
  },
  not_supported: {
    en: 'Not supported by the selected evidence',
    hi: 'चयनित साक्ष्यों द्वारा समर्थित नहीं',
    enShort: 'Not supported',
    hiShort: 'समर्थित नहीं',
    tone: 'bg-danger-soft text-danger-ink',
    icon: ShieldX,
  },
  insufficient_data: {
    en: 'Insufficient data',
    hi: 'अपर्याप्त डेटा',
    enShort: 'Insufficient data',
    hiShort: 'अपर्याप्त डेटा',
    tone: 'bg-surface-2 text-ink-soft',
    icon: CircleHelp,
  },
};

export function ClassificationBadge({
  classification,
  short = false,
  className,
}: {
  classification: Classification;
  short?: boolean;
  className?: string;
}) {
  const { language } = useUi();
  const meta = CLASSIFICATION_META[classification];
  const Icon = meta.icon;
  const label = short
    ? language === 'hi'
      ? meta.hiShort
      : meta.enShort
    : language === 'hi'
      ? meta.hi
      : meta.en;
  return (
    <span className={classNames('badge', meta.tone, className)} data-classification={classification}>
      <Icon aria-hidden="true" size={13} strokeWidth={2.4} />
      {label}
    </span>
  );
}

/* ------------------------------- Callout --------------------------------- */

export function Callout({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success';
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const tones = {
    info: 'border-accent-2/25 bg-info-soft text-ink',
    warn: 'border-warn/30 bg-warn-soft text-ink',
    danger: 'border-danger/30 bg-danger-soft text-ink',
    success: 'border-accent/30 bg-success-soft text-ink',
  } as const;
  const Icon = tone === 'warn' || tone === 'danger' ? AlertTriangle : tone === 'success' ? ShieldCheck : Info;
  return (
    <div className={classNames('flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed', tones[tone], className)} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon aria-hidden="true" size={17} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={classNames(Boolean(title) && 'mt-0.5', 'text-[0.84rem] leading-relaxed text-ink-soft')}>{children}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------ Async states ----------------------------- */

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useUi();
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center" role="status" aria-live="polite">
      <LoaderCircle className="spin text-accent" size={26} aria-hidden="true" />
      <p className="text-sm font-medium text-ink-soft">{label ?? t('Loading data…', 'डेटा लोड हो रहा है…')}</p>
    </div>
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useUi();
  return (
    <div className="card flex flex-col items-start gap-3 px-5 py-6 sm:flex-row sm:items-center sm:justify-between" role="alert">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={20} aria-hidden="true" />
        <div>
          <p className="font-semibold">{title ?? t('Something went wrong', 'कुछ गड़बड़ हो गई')}</p>
          <p className="mt-1 text-sm text-ink-soft">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm shrink-0" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          {t('Try again', 'फिर कोशिश करें')}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      {icon ? <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-2 text-ink-soft">{icon}</div> : null}
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-1.5 max-w-md text-sm text-ink-soft">{description}</p> : null}
      {action ? <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={classNames('skeleton', className)} aria-hidden="true" />;
}

/* -------------------------------- Modal ---------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  const { t } = useUi();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTarget = panelRef.current?.querySelector<HTMLElement>('[data-autofocus], button, [href], input, select, textarea');
    focusTarget?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0f1c26]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={classNames(
          'card flex max-h-[92vh] w-full flex-col overflow-hidden !rounded-b-none sm:!rounded-b-2xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line/60 px-5 py-4">
          <h2 id={titleId} className="min-w-0 text-base font-semibold sm:text-lg">
            {title}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon shrink-0" onClick={onClose} aria-label={t('Close dialog', 'डायलॉग बंद करें')}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line/60 px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
