/** Settings — compact reading, accessibility and local-data controls. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accessibility,
  Check,
  Database,
  Eye,
  FlaskConical,
  Globe,
  Languages,
  RotateCcw,
  Settings as SettingsIcon,
  Trash2,
} from 'lucide-react';
import type { ContrastPreference, ExplanationLevel, Language, MotionPreference, TextSize } from '../types';
import { usePageTitle, useUi } from '../app/hooks';
import {
  DEFAULT_PREFERENCES,
  useActivity,
  useInvestigations,
  usePreferences,
} from '../app/store';
import { Modal } from '../components/ui';
import { formatCount } from '../utils/format';

type ConfirmKind = 'preferences' | 'investigations' | 'missions' | 'recents' | null;

function OptionCard<T extends string>({
  name,
  value,
  current,
  onSelect,
  title,
  description,
  testId,
}: {
  name: string;
  value: T;
  current: T;
  onSelect: (value: T) => void;
  title: string;
  description: string;
  testId: string;
}) {
  const selected = value === current;
  return (
    <label
      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
        selected ? 'border-accent/50 bg-surface shadow-[var(--shadow-neu-inset)]' : 'border-line/60 bg-surface hover:bg-surface-2/60'
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={selected}
        onChange={() => onSelect(value)}
        className="mt-0.5 accent-[var(--color-accent)]"
        data-testid={testId}
      />
      <span className="min-w-0">
        <span className="block text-[0.82rem] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-[0.72rem] leading-snug text-ink-soft">{description}</span>
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const { t } = useUi();
  const language = usePreferences((s) => s.language);
  const level = usePreferences((s) => s.explanationLevel);
  const textSize = usePreferences((s) => s.textSize);
  const contrast = usePreferences((s) => s.contrast);
  const motion = usePreferences((s) => s.motion);
  const setLanguage = usePreferences((s) => s.setLanguage);
  const setExplanationLevel = usePreferences((s) => s.setExplanationLevel);
  const setTextSize = usePreferences((s) => s.setTextSize);
  const setContrast = usePreferences((s) => s.setContrast);
  const setMotion = usePreferences((s) => s.setMotion);
  const resetPreferences = usePreferences((s) => s.resetPreferences);

  const savedCount = useInvestigations((s) => s.items.length);
  const clearInvestigations = useInvestigations((s) => s.clearInvestigations);
  const recents = useActivity((s) => s.recents);
  const missions = useActivity((s) => s.missions);
  const clearRecents = useActivity((s) => s.clearRecents);
  const resetMissions = useActivity((s) => s.resetMissions);

  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  usePageTitle(t('Settings', 'सेटिंग्स'));

  const toast = (message: string) => {
    setSavedNote(message);
    window.setTimeout(() => setSavedNote(null), 3500);
  };

  const missionCount = Object.values(missions).filter((m) => m.completed || m.hypothesis || m.answer || m.stepsDone.length > 0).length;

  const onConfirm = () => {
    if (confirm === 'preferences') {
      resetPreferences();
      toast(t('Preferences reset to defaults.', 'प्राथमिकताएँ डिफ़ॉल्ट पर लौटा दी गईं।'));
    } else if (confirm === 'investigations') {
      clearInvestigations();
      toast(t('All saved investigations were removed.', 'सभी सहेजी जाँचें हटा दी गईं।'));
    } else if (confirm === 'missions') {
      resetMissions();
      toast(t('Mission progress was reset.', 'मिशन प्रगति रीसेट कर दी गई।'));
    } else if (confirm === 'recents') {
      clearRecents();
      toast(t('Recent activity was cleared.', 'हाल की गतिविधि साफ़ कर दी गई।'));
    }
    setConfirm(null);
  };

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Preferences', 'प्राथमिकताएँ')}</p>
          <h1 className="h-page text-ink">{t('Settings', 'सेटिंग्स')}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {t('Language, reading level, accessibility and the data kept on this device.', 'भाषा, पठन स्तर, सुलभता और इस डिवाइस पर रखा डेटा।')}
          </p>
        </div>
        <Link to="/about" className="btn btn-ghost btn-sm">
          {t('How ASTRION works', 'ASTRION कैसे काम करता है')}
        </Link>
      </header>

      {savedNote ? (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-accent/30 bg-success-soft px-3.5 py-2 text-[0.82rem] text-success-ink" role="status" data-testid="settings-status">
          <Check size={15} aria-hidden="true" /> {savedNote}
        </p>
      ) : null}

      <div className="space-y-3.5">
        {/* Language + level */}
        <div className="grid gap-3.5 lg:grid-cols-2">
          <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="settings-language">
            <h2 id="settings-language" className="mb-2.5 flex items-center gap-2 text-base font-bold">
              <Languages size={17} className="text-accent" aria-hidden="true" />
              {t('Language', 'भाषा')}
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { value: 'en', title: 'English', desc: 'Interface and explanations in English.' },
                  { value: 'hi', title: 'हिंदी', desc: 'इंटरफ़ेस और व्याख्याएँ हिंदी में।' },
                ] as { value: Language; title: string; desc: string }[]
              ).map((opt) => (
                <OptionCard<Language>
                  key={opt.value}
                  name="language"
                  value={opt.value}
                  current={language}
                  onSelect={(v) => {
                    setLanguage(v);
                    toast(v === 'hi' ? 'भाषा हिंदी कर दी गई।' : 'Language set to English.');
                  }}
                  title={opt.title}
                  description={opt.desc}
                  testId={`language-${opt.value}`}
                />
              ))}
            </div>
            <p className="mt-2 text-[0.7rem] leading-snug text-ink-soft">
              {t('Dataset field names stay in English.', 'डेटासेट क्षेत्रों के नाम अंग्रेज़ी में रहते हैं।')}
            </p>
          </section>

          <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="settings-level">
            <h2 id="settings-level" className="mb-2.5 flex items-center gap-2 text-base font-bold">
              <FlaskConical size={17} className="text-accent-2" aria-hidden="true" />
              {t('Explanation level', 'व्याख्या स्तर')}
            </h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { value: 'beginner', title: 'Beginner', desc: 'Main idea first.' },
                  { value: 'student', title: 'Student', desc: 'Numbers and meaning.' },
                  { value: 'advanced', title: 'Advanced', desc: 'Intervals and rules.' },
                ] as { value: ExplanationLevel; title: string; desc: string }[]
              ).map((opt) => (
                <OptionCard<ExplanationLevel>
                  key={opt.value}
                  name="explanationLevel"
                  value={opt.value}
                  current={level}
                  onSelect={(v) => {
                    setExplanationLevel(v);
                    toast(t(`Explanation level set to ${opt.title}.`, `व्याख्या स्तर ${opt.title} कर दिया गया।`));
                  }}
                  title={t(opt.title, opt.value === 'beginner' ? 'शुरुआती' : opt.value === 'student' ? 'विद्यार्थी' : 'उन्नत')}
                  description={t(
                    opt.desc,
                    opt.value === 'beginner' ? 'पहले मुख्य विचार।' : opt.value === 'student' ? 'संख्याएँ और अर्थ।' : 'अंतराल और नियम।',
                  )}
                  testId={`level-${opt.value}`}
                />
              ))}
            </div>
            <p className="mt-2 text-[0.7rem] leading-snug text-ink-soft">
              {t('Numbers and classifications never change with the level — only the wording.', 'स्तर बदलने से संख्याएँ और वर्गीकरण नहीं बदलते — केवल शब्द।')}
            </p>
          </section>
        </div>

        {/* Accessibility */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="settings-accessibility">
          <h2 id="settings-accessibility" className="mb-3 flex items-center gap-2 text-base font-bold">
            <Accessibility size={17} className="text-warn" aria-hidden="true" />
            {t('Accessibility', 'सुलभता')}
          </h2>

          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr_1.25fr]">
            <fieldset>
              <legend className="mb-1.5 text-[0.8rem] font-semibold">{t('Text size', 'पाठ का आकार')}</legend>
              <div className="space-y-1.5">
                {(
                  [
                    { value: 'normal', en: 'Default (100%)', hi: 'डिफ़ॉल्ट (100%)' },
                    { value: 'large', en: 'Large (112.5%)', hi: 'बड़ा (112.5%)' },
                    { value: 'xlarge', en: 'Extra large (125%)', hi: 'अतिरिक्त बड़ा (125%)' },
                  ] as { value: TextSize; en: string; hi: string }[]
                ).map((opt) => (
                  <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-[0.8rem]">
                    <input
                      type="radio"
                      name="textSize"
                      checked={textSize === opt.value}
                      onChange={() => setTextSize(opt.value)}
                      className="accent-[var(--color-accent)]"
                      data-testid={`textsize-${opt.value}`}
                    />
                    {t(opt.en, opt.hi)}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 flex items-center gap-1.5 text-[0.8rem] font-semibold">
                <Eye size={13} aria-hidden="true" /> {t('Contrast', 'कंट्रास्ट')}
              </legend>
              <div className="space-y-1.5">
                {(
                  [
                    { value: 'normal', en: 'Standard palette', hi: 'मानक पैलेट' },
                    { value: 'high', en: 'High contrast', hi: 'उच्च कंट्रास्ट' },
                  ] as { value: ContrastPreference; en: string; hi: string }[]
                ).map((opt) => (
                  <label key={opt.value} className="flex cursor-pointer items-start gap-2 text-[0.8rem]">
                    <input
                      type="radio"
                      name="contrast"
                      checked={contrast === opt.value}
                      onChange={() => setContrast(opt.value)}
                      className="mt-0.5 accent-[var(--color-accent)]"
                      data-testid={`contrast-${opt.value}`}
                    />
                    {t(opt.en, opt.hi)}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 text-[0.8rem] font-semibold">{t('Motion', 'गति')}</legend>
              <div className="space-y-1.5">
                {(
                  [
                    { value: 'system', en: 'Follow system', hi: 'सिस्टम का पालन करें' },
                    { value: 'reduce', en: 'Always reduce motion', hi: 'गति हमेशा कम करें' },
                  ] as { value: MotionPreference; en: string; hi: string }[]
                ).map((opt) => (
                  <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-[0.8rem]">
                    <input
                      type="radio"
                      name="motion"
                      checked={motion === opt.value}
                      onChange={() => setMotion(opt.value)}
                      className="accent-[var(--color-accent)]"
                      data-testid={`motion-${opt.value}`}
                    />
                    {t(opt.en, opt.hi)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="inset-field min-w-0 px-3 py-2.5 text-[0.74rem] leading-relaxed text-ink-soft">
              <p className="font-semibold text-ink">{t('Preview', 'झलक')}</p>
              <p className="mt-1">
                {t(
                  'Annual mean temperature in Jamshedpur rose by about 0.31 °C per decade (1991–2025), 95% CI +0.19 to +0.42 °C.',
                  'जमशेदपुर का वार्षिक औसत तापमान 1991–2025 में लगभग 0.31 °C प्रति दशक बढ़ा, 95% CI +0.19 से +0.42 °C।',
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Local data */}
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="settings-data">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="settings-data" className="flex items-center gap-2 text-base font-bold">
                <Database size={17} className="text-ink-soft" aria-hidden="true" />
                {t('Data stored in this browser', 'इस ब्राउज़र में रखा डेटा')}
              </h2>
              <p className="mt-0.5 text-[0.72rem] text-ink-soft">
                {t('Local only — no account, no server copy. Clearing site data removes it too.', 'केवल स्थानीय — कोई खाता या सर्वर प्रति नहीं। साइट डेटा साफ़ करने पर यह भी हटता है।')}
              </p>
            </div>
            <Globe size={15} className="mt-1 hidden shrink-0 text-ink-soft sm:block" aria-hidden="true" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                title: t('Preferences', 'प्राथमिकताएँ'),
                count: t('Language, level, size, contrast, motion', 'भाषा, स्तर, आकार, कंट्रास्ट, गति'),
                action: t('Reset preferences', 'प्राथमिकताएँ रीसेट करें'),
                onClick: () => setConfirm('preferences'),
                testId: 'reset-preferences',
                icon: SettingsIcon,
              },
              {
                title: t('Saved investigations', 'सहेजी जाँचें'),
                count: t(`${formatCount(savedCount)} saved`, `${formatCount(savedCount)} सहेजी`),
                action: t('Delete all saved investigations', 'सभी सहेजी जाँचें हटाएँ'),
                onClick: () => setConfirm('investigations'),
                disabled: savedCount === 0,
                testId: 'reset-investigations',
                icon: Trash2,
              },
              {
                title: t('Mission progress', 'मिशन प्रगति'),
                count: t(`${missionCount} started or completed`, `${missionCount} शुरू या पूर्ण`),
                action: t('Reset mission progress', 'मिशन प्रगति रीसेट करें'),
                onClick: () => setConfirm('missions'),
                disabled: missionCount === 0,
                testId: 'reset-missions',
                icon: RotateCcw,
              },
              {
                title: t('Recent activity', 'हाल की गतिविधि'),
                count: t(`${formatCount(recents.length)} recent item(s)`, `${formatCount(recents.length)} हाल की वस्तुएँ`),
                action: t('Clear recent activity', 'हाल की गतिविधि साफ़ करें'),
                onClick: () => setConfirm('recents'),
                disabled: recents.length === 0,
                testId: 'reset-recents',
                icon: Trash2,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="surface-soft flex min-w-0 flex-col items-start gap-1.5 p-3">
                  <p className="text-[0.8rem] font-semibold text-ink">{card.title}</p>
                  <p className="min-h-[2em] text-[0.68rem] leading-snug text-ink-soft">{card.count}</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm mt-auto"
                    onClick={card.onClick}
                    disabled={card.disabled}
                    data-testid={card.testId}
                  >
                    <Icon size={13} aria-hidden="true" />
                    {card.action}
                  </button>
                </div>
              );
            })}
          </div>
          <details className="mt-3 text-[0.74rem] leading-relaxed text-ink-soft">
            <summary className="cursor-pointer text-[0.76rem] font-semibold text-ink">
              {t('Network requests made by ASTRION', 'ASTRION द्वारा किए गए नेटवर्क अनुरोध')}
            </summary>
            <ul className="mt-2 grid gap-1.5 md:grid-cols-3">
              {[
                {
                  title: t('Current weather', 'वर्तमान मौसम'),
                  provider: 'Open-Meteo Forecast API',
                  status: t('Auto on Dashboard & Climate Lab · cached 10 min · refreshes every 10 min while visible', 'डैशबोर्ड और क्लाइमेट लैब में स्वतः · 10 मिनट कैश · दिखने पर हर 10 मिनट में ताज़ा'),
                },
                {
                  title: t('Live climate range', 'लाइव जलवायु अवधि'),
                  provider: 'Open-Meteo Historical Weather API',
                  status: t('Only when you press “Fetch live range” · bundled snapshot is the default', 'केवल “लाइव अवधि लाएँ” दबाने पर · बंडल स्नैपशॉट डिफ़ॉल्ट है'),
                },
                {
                  title: t('ISS tracker', 'ISS ट्रैकर'),
                  provider: 'wheretheiss.at · independent community API',
                  status: t('Off by default · refresh every 30 s only while enabled and visible', 'डिफ़ॉल्ट रूप से बंद · चालू और दृश्य होने पर ही हर 30 सेकंड में ताज़ा'),
                },
              ].map((item) => (
                <li key={item.title} className="surface-soft px-3 py-2">
                  <span className="block text-[0.78rem] font-semibold text-ink">{item.title}</span>
                  <span className="mono mt-0.5 block break-words text-[0.64rem] text-ink-soft">{item.provider}</span>
                  <span className="mt-0.5 block text-[0.68rem] leading-snug">{item.status}</span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={
          confirm === 'preferences'
            ? t('Reset preferences?', 'प्राथमिकताएँ रीसेट करें?')
            : confirm === 'investigations'
              ? t('Delete all saved investigations?', 'सभी सहेजी जाँचें हटाएँ?')
              : confirm === 'missions'
                ? t('Reset mission progress?', 'मिशन प्रगति रीसेट करें?')
                : t('Clear recent activity?', 'हाल की गतिविधि साफ़ करें?')
        }
        footer={
          <>
            <button type="button" className={confirm === 'preferences' ? 'btn btn-primary' : 'btn btn-danger'} onClick={onConfirm} data-testid="confirm-settings-action">
              {t('Yes, continue', 'हाँ, आगे बढ़ें')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)} data-testid="cancel-settings-action">
              {t('Cancel', 'रद्द')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-soft">
          {confirm === 'preferences'
            ? t(`Language returns to English, explanation level to Student, text size, contrast and motion to defaults (${DEFAULT_PREFERENCES.textSize}/${DEFAULT_PREFERENCES.contrast}/${DEFAULT_PREFERENCES.motion}). Saved reports and notes are not affected.`, `भाषा अंग्रेज़ी, व्याख्या स्तर विद्यार्थी, पाठ आकार, कंट्रास्ट और गति डिफ़ॉल्ट पर लौट आते हैं। सहेजी रिपोर्टें और नोट्स अप्रभावित रहते हैं।`)
            : confirm === 'investigations'
              ? t(`All ${savedCount} saved reports and their notes will be deleted from this browser. Export them from My Investigations first if you want a copy. This cannot be undone.`, `सभी ${savedCount} सहेजी रिपोर्टें और उनके नोट्स इस ब्राउज़र से हट जाएँगे। प्रति चाहिए तो पहले मेरी जाँचें से निर्यात कीजिए। इसे वापस नहीं किया जा सकता।`)
              : confirm === 'missions'
                ? t('Hypotheses, answers and step checklists for all five missions will be cleared. This cannot be undone.', 'सभी पाँच मिशनों की परिकल्पनाएँ, उत्तर और चरण सूचियाँ हट जाएँगी। इसे वापस नहीं किया जा सकता।')
                : t('The recent-items list is cleared. Saved reports are not affected.', 'हाल की वस्तुओं की सूची साफ़ हो जाती है। सहेजी रिपोर्टें अप्रभावित रहती हैं।')}
        </p>
      </Modal>
    </div>
  );
}
