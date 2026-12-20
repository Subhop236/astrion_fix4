/** 404 — shown for any unknown hash route. */
import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';

export default function NotFoundPage() {
  const { t } = useUi();
  usePageTitle(t('Page not found', 'पृष्ठ नहीं मिला'));

  return (
    <div className="page-enter mx-auto max-w-xl py-10 text-center">
      <p className="mono text-6xl font-bold tracking-tight text-accent-2" aria-hidden="true">
        404
      </p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">{t('This page could not be found', 'यह पृष्ठ नहीं मिला')}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
        {t(
          'The address may be mistyped or the page may have moved. Every working part of ASTRION is reachable from the navigation, or you can start from one of these.',
          'पता गलत लिखा हो सकता है या पृष्ठ स्थानांतरित हो गया हो। ASTRION का हर कार्यशील भाग नेविगेशन से पहुँच योग्य है, या आप इनमें से किसी से शुरू कर सकते हैं।',
        )}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn btn-primary">
          <Home size={15} aria-hidden="true" />
          {t('Home', 'होम')}
        </Link>
        <Link to="/evidence" className="btn btn-secondary">
          <Compass size={15} aria-hidden="true" />
          {t('Evidence Engine', 'साक्ष्य इंजन')}
        </Link>
        <Link to="/dashboard" className="btn btn-ghost">
          {t('Dashboard', 'डैशबोर्ड')}
        </Link>
      </div>
    </div>
  );
}
