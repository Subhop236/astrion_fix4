/** Optional ISS position tracker. Off until the user enables it; values are never interpolated. */
import { useEffect, useState } from 'react';
import { ExternalLink, Globe2, Info, RefreshCw, Satellite, WifiOff } from 'lucide-react';
import { useUi } from '../app/hooks';
import { useIssPosition } from '../app/useIss';
import { formatCoordinates } from '../services/data/issClient';
import type { IssPosition } from '../types';
import { classNames, formatDateTimeUtc, formatNumber } from '../utils/format';

export function IssTracker({
  compact = false,
  className,
  testIdPrefix = 'iss',
  onPosition,
}: {
  compact?: boolean;
  className?: string;
  testIdPrefix?: string;
  /** Optional callback for the latest verbatim position, or null when tracking is off. */
  onPosition?: (position: IssPosition | null) => void;
}) {
  const { t } = useUi();
  const [enabled, setEnabled] = useState(false);
  const { status, data, error, stale, refresh } = useIssPosition(enabled);

  useEffect(() => {
    onPosition?.(enabled ? data : null);
  }, [enabled, data, onPosition]);

  const timestampIso = data?.timestampMs ? new Date(data.timestampMs).toISOString() : null;
  const offline = error?.code === 'offline';

  return (
    <section
      className={classNames(
        compact ? 'rounded-xl border border-white/10 bg-white/[0.04] p-3 text-white' : 'card p-4 sm:p-5',
        className,
      )}
      aria-label={t('Optional ISS tracker', 'वैकल्पिक ISS ट्रैकर')}
      data-testid={`${testIdPrefix}-tracker`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span
            className={classNames(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              compact ? 'bg-white/10 text-[#9ec7ea]' : 'bg-surface-2 text-accent-2',
            )}
          >
            <Satellite size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p
              className={classNames(
                'text-[0.66rem] font-bold uppercase tracking-[0.09em]',
                compact ? 'text-[#9ec7ea]' : 'text-accent-2',
              )}
            >
              {t('Optional · live ISS position', 'वैकल्पिक · लाइव ISS स्थिति')}
            </p>
            <h3 className={classNames('mt-0.5 font-semibold leading-snug', compact ? 'text-sm text-white' : 'text-base text-ink')}>
              {t('Track the International Space Station', 'अंतर्राष्ट्रीय अंतरिक्ष स्टेशन को ट्रैक करें')}
            </h3>
          </div>
        </div>
        <button
          type="button"
          className={classNames('btn btn-sm shrink-0', compact ? 'border border-white/15 bg-white/10 text-white hover:bg-white/15' : 'btn-secondary')}
          onClick={() => setEnabled((value) => !value)}
          aria-pressed={enabled}
          data-testid={`${testIdPrefix}-toggle`}
        >
          {enabled ? t('Stop tracking', 'ट्रैकिंग रोकें') : t('Track ISS', 'ISS ट्रैक करें')}
        </button>
      </div>

      {!enabled ? (
        <p className={classNames('mt-2.5 text-xs leading-relaxed', compact ? 'text-white/65' : 'text-ink-soft')}>
          {t(
            'Off by default. When enabled, ASTRION reads the latest position from the independent wheretheiss.at API and refreshes only while this page is visible. No orbit or position is ever estimated.',
            'डिफ़ॉल्ट रूप से बंद। चालू करने पर ASTRION स्वतंत्र wheretheiss.at API से नवीनतम स्थिति पढ़ता है और केवल पृष्ठ दिखने पर ताज़ा करता है। कोई कक्षा या स्थिति अनुमानित नहीं की जाती।',
          )}
        </p>
      ) : (
        <div className="mt-3">
          {status === 'loading' && !data ? (
            <p className={classNames('flex items-center gap-2 text-xs', compact ? 'text-white/70' : 'text-ink-soft')} role="status">
              <RefreshCw size={13} className="spin" aria-hidden="true" />
              {t('Requesting the latest ISS position…', 'नवीनतम ISS स्थिति माँगी जा रही है…')}
            </p>
          ) : null}

          {!data && status === 'error' ? (
            <div
              className={classNames(
                'rounded-xl border px-3 py-2.5 text-xs leading-relaxed',
                compact ? 'border-amber-300/30 bg-amber-300/10 text-white/80' : 'border-warn/30 bg-warn-soft text-ink-soft',
              )}
              role="status"
              data-testid={`${testIdPrefix}-error`}
            >
              <p className={classNames('flex items-center gap-1.5 font-semibold', compact ? 'text-white' : 'text-ink')}>
                {offline ? <WifiOff size={13} aria-hidden="true" /> : <Info size={13} aria-hidden="true" />}
                {offline
                  ? t('ISS position is unavailable offline.', 'ऑफ़लाइन होने पर ISS स्थिति उपलब्ध नहीं है।')
                  : t('ISS position is unavailable right now.', 'अभी ISS स्थिति उपलब्ध नहीं है।')}
              </p>
              {error && !offline ? <p className="mono mt-1 break-words text-[0.66rem] opacity-80">{error.message}</p> : null}
            </div>
          ) : null}

          {data ? (
            <>
              <dl className={classNames('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')}>
                {[
                  { label: t('Latitude', 'अक्षांश'), value: `${formatNumber(data.latitude, 2)}°` },
                  { label: t('Longitude', 'देशांतर'), value: `${formatNumber(data.longitude, 2)}°` },
                  { label: t('Altitude', 'ऊँचाई'), value: data.altitudeKm !== null ? `${formatNumber(data.altitudeKm, 1)} km` : '—' },
                  { label: t('Velocity', 'गति'), value: data.velocityKmh !== null ? `${formatNumber(data.velocityKmh, 0)} km/h` : '—' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={classNames(
                      'min-w-0 rounded-lg px-2.5 py-2',
                      compact ? 'bg-white/[0.06]' : 'inset-field',
                    )}
                  >
                    <dt className={classNames('text-[0.62rem] font-semibold uppercase tracking-wide', compact ? 'text-white/55' : 'text-ink-soft')}>
                      {item.label}
                    </dt>
                    <dd className={classNames('mono mt-0.5 truncate text-sm font-semibold', compact ? 'text-white' : 'text-ink')}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className={classNames('mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.68rem]', compact ? 'text-white/60' : 'text-ink-soft')}>
                <span className="inline-flex items-center gap-1">
                  <Globe2 size={12} aria-hidden="true" />
                  <span className="mono">{formatCoordinates(data.latitude, data.longitude)}</span>
                </span>
                {timestampIso ? (
                  <span>
                    {t('Position time', 'स्थिति समय')} <span className="mono">{formatDateTimeUtc(timestampIso)}</span>
                  </span>
                ) : null}
                <button
                  type="button"
                  className={classNames('btn btn-sm ml-auto', compact ? 'border border-white/15 bg-white/10 text-white hover:bg-white/15' : 'btn-ghost')}
                  onClick={refresh}
                  disabled={status === 'loading'}
                  data-testid={`${testIdPrefix}-refresh`}
                >
                  <RefreshCw size={12} aria-hidden="true" className={status === 'loading' ? 'spin' : undefined} />
                  {t('Refresh', 'ताज़ा करें')}
                </button>
              </div>
              {stale && error ? (
                <p className={classNames('mt-2 text-[0.68rem]', compact ? 'text-amber-200/85' : 'text-warn')} role="status" data-testid={`${testIdPrefix}-stale`}>
                  {t('Last refresh failed — showing the last known position.', 'अंतिम रीफ़्रेश विफल — अंतिम ज्ञात स्थिति दिखाई गई है।')}
                </p>
              ) : null}
            </>
          ) : null}

          <p className={classNames('mt-2.5 border-t pt-2 text-[0.66rem] leading-relaxed', compact ? 'border-white/10 text-white/50' : 'border-line/60 text-ink-soft')}>
            {t('Live values from ', 'लाइव मान ')}
            <a
              href="https://wheretheiss.at/"
              target="_blank"
              rel="noopener noreferrer"
              className={classNames('inline-flex items-center gap-0.5 underline underline-offset-2', compact ? 'text-white/80' : 'text-accent-strong')}
            >
              wheretheiss.at
              <ExternalLink size={10} aria-hidden="true" />
            </a>
            {t(
              ' (an independent community API, not NASA). Values are shown as returned, not predicted.',
              ' से (स्वतंत्र समुदाय API, NASA नहीं)। मान जैसे मिलते हैं वैसे दिखाए जाते हैं, अनुमानित नहीं।',
            )}
          </p>
        </div>
      )}
    </section>
  );
}
