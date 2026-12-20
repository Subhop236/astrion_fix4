/** About — purpose, scientific principles, technology, team and asset credits. */
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  BrainCircuit,
  CloudSun,
  Cpu,
  FlaskConical,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Orbit,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';

export default function AboutPage() {
  const { t } = useUi();
  usePageTitle(t('About', 'परिचय'));

  const pillars = [
    {
      icon: FlaskConical,
      title: t('Evidence before answers', 'उत्तर से पहले साक्ष्य'),
      body: t(
        'Every conclusion in the Evidence Engine is computed from the bundled data, shown with the numbers behind it, and classified by rules published on the Sources page. If the data cannot support a judgement, the result says “insufficient data”.',
        'साक्ष्य इंजन का हर निष्कर्ष बंडल डेटा से निकाला जाता है, उसके पीछे की संख्याओं के साथ दिखाया जाता है, और स्रोत पृष्ठ पर प्रकाशित नियमों से वर्गीकृत होता है। यदि डेटा निर्णय का समर्थन नहीं कर सकता, तो परिणाम “अपर्याप्त डेटा” कहता है।',
      ),
    },
    {
      icon: BrainCircuit,
      title: t('Honest about intelligence', 'बुद्धिमत्ता के बारे में ईमानदार'),
      body: t(
        'ASTRION is not an AI chatbot. It has no language model, no external AI API and no hidden prompt. Its explanations are deterministic templates filled with computed numbers in English and Hindi at three reading levels. The keyword matcher is a small readable rule table that returns “not supported” outside the six guided investigations.',
        'ASTRION कोई AI चैटबॉट नहीं है। इसमें कोई भाषा मॉडल, बाहरी AI API या छिपा प्रॉम्प्ट नहीं है। इसकी व्याख्याएँ परिकलित संख्याओं से भरे निश्चित टेम्पलेट हैं, अंग्रेज़ी और हिंदी में तीन पठन स्तरों पर। कीवर्ड मैचर एक छोटी पठनीय नियम तालिका है जो छह निर्देशित जाँचों से बाहर “समर्थित नहीं” देती है।',
      ),
    },
    {
      icon: CloudSun,
      title: t('Real climate records, stated limits', 'वास्तविक जलवायु रिकॉर्ड, स्पष्ट सीमाएँ'),
      body: t(
        'Thirty-five years (1991–2025) of daily ERA5 reanalysis values for eight Indian cities from Open-Meteo. Rainfall is always summed, never averaged per day; anomalies always name their baseline; no local trend is turned into a cause or a forecast.',
        'Open-Meteo से आठ भारतीय शहरों के 35 वर्ष (1991–2025) के दैनिक ERA5 पुनर्विश्लेषण मान। वर्षा सदैव जोड़ी जाती है, प्रति दिन औसत कभी नहीं; विसंगति सदैव अपना आधार बताती है; स्थानीय प्रवृत्ति को कारण या भविष्यवाणी नहीं बनाया जाता।',
      ),
    },
    {
      icon: Orbit,
      title: t('Exoplanets without overclaiming', 'बिना अति-दावे के बाह्यग्रह'),
      body: t(
        'The complete PSCompPars snapshot from the NASA Exoplanet Archive, with missing values kept as “not reported” and never as zero, mass provenance shown on every planet, and a clear line between “Earth-sized” (a radius label) and “Earth-like” (not something radius can show).',
        'NASA Exoplanet Archive का पूरा PSCompPars स्नैपशॉट, जिसमें अनुपलब्ध मान “not reported” रहते हैं और कभी शून्य नहीं, हर ग्रह पर द्रव्यमान का स्रोत दिखता है, और “पृथ्वी-आकार” (त्रिज्या का लेबल) तथा “पृथ्वी-जैसा” (जो त्रिज्या नहीं दिखा सकती) के बीच स्पष्ट रेखा है।',
      ),
    },
  ];

  const notList = [
    t('Not a chatbot or a general-purpose AI assistant.', 'चैटबॉट या सामान्य-उद्देश्य वाला AI सहायक नहीं।'),
    t('Not a climate predictor or a source of future projections.', 'जलवायु भविष्यवक्ता या भविष्य के अनुमानों का स्रोत नहीं।'),
    t('Not a habitability calculator or a source of Earth-like claims.', 'निवास-योग्यता कैलकुलेटर या पृथ्वी-जैसे दावों का स्रोत नहीं।'),
    t('Not affiliated with or endorsed by Open-Meteo, ECMWF, Copernicus, Caltech or NASA.', 'Open-Meteo, ECMWF, Copernicus, Caltech या NASA से संबद्ध या उनके द्वारा समर्थित नहीं।'),
    t('Not a substitute for peer-reviewed climate or astronomy sources.', 'समीक्षित जलवायु या खगोल विज्ञान स्रोतों का विकल्प नहीं।'),
  ];

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <p className="sci-label mb-1">{t('About', 'परिचय')}</p>
          <h1 className="h-page text-ink">{t('About ASTRION', 'ASTRION के बारे में')}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            {t(
              'A scientific intelligence and discovery lab for Grade 9–12 students: real public climate and exoplanet data, turned into charts and evidence-based explanations that show their work.',
              'कक्षा 9–12 के विद्यार्थियों के लिए वैज्ञानिक बुद्धिमत्ता और खोज प्रयोगशाला: वास्तविक सार्वजनिक जलवायु और बाह्यग्रह डेटा, चार्ट और साक्ष्य-आधारित व्याख्याओं में, जो अपना काम दिखाती हैं।',
            )}
          </p>
        </div>
        <Link to="/sources" className="btn btn-secondary btn-sm">
          <BookMarked size={14} aria-hidden="true" />
          {t('Sources & methods', 'स्रोत और विधियाँ')}
        </Link>
      </header>

      <div className="space-y-3.5">
        <section className="card p-4 sm:p-5">
          <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <h2 className="text-lg font-bold tracking-tight">{t('Why ASTRION exists', 'ASTRION क्यों बना')}</h2>
              <div className="mt-2 space-y-2.5 text-[0.86rem] leading-relaxed text-ink-soft">
                <p>
                  {t(
                    'Science textbooks often present conclusions without the working. Real datasets are messy, uncertain and full of missing values. Students are rarely asked to decide how much a number can actually support.',
                    'विज्ञान की पाठ्यपुस्तकें अक्सर निष्कर्ष बिना काम दिखाए देती हैं। वास्तविक डेटासेट गंदे, अनिश्चित और अनुपलब्ध मानों से भरे होते हैं। विद्यार्थियों से शायद ही पूछा जाता है कि कोई संख्या वास्तव में कितना समर्थन कर सकती है।',
                  )}
                </p>
                <p>
                  {t(
                    'ASTRION starts from real observations — daily temperatures and rainfall for Indian cities, and confirmed exoplanets from NASA’s archive — and asks students to investigate six guided questions. Each one computes the findings, draws the chart, writes a plain-language explanation at the chosen reading level, lists missing information and limitations, and gives a conclusion with a transparent classification.',
                    'ASTRION वास्तविक प्रेक्षणों से शुरू होता है — भारतीय शहरों का दैनिक तापमान और वर्षा, और NASA आर्काइव के पुष्ट बाह्यग्रह — और विद्यार्थियों से छह निर्देशित प्रश्नों की जाँच करवाता है। हर प्रश्न निष्कर्ष निकालता है, चार्ट बनाता है, चुने पठन स्तर पर सरल भाषा में व्याख्या लिखता है, अनुपलब्ध जानकारी और सीमाएँ गिनाता है, और पारदर्शी वर्गीकरण के साथ निष्कर्ष देता है।',
                  )}
                </p>
                <p>
                  {t(
                    'Built by The Disruptors 404 for ATLAS Hackathon 2026, challenge SC5 — Climate and Space Data Explorer — with a zero-rupee budget, free and open data, and static hosting. It runs entirely in the browser, works offline once loaded, needs no login, and keeps notes and saved reports on this device.',
                    'द डिसरप्टर्स 404 द्वारा ATLAS हैकाथॉन 2026 की चुनौती SC5 — जलवायु और अंतरिक्ष डेटा एक्सप्लोरर — के लिए बनाया गया, शून्य-रुपये बजट, मुफ़्त और खुले डेटा तथा स्टैटिक होस्टिंग के साथ। यह पूरी तरह ब्राउज़र में चलता है, लोड होने के बाद ऑफ़लाइन काम करता है, लॉगिन नहीं माँगता, और नोट्स व सहेजी रिपोर्टें इसी डिवाइस पर रखता है।',
                  )}
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-accent/25 bg-success-soft/70 p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-success-ink">
                <ShieldCheck size={16} aria-hidden="true" /> {t('Three promises', 'तीन वादे')}
              </h3>
              <ul className="mt-2.5 space-y-2.5 text-[0.82rem] leading-relaxed text-ink">
                <li>
                  <strong>{t('Every number is real or absent.', 'हर संख्या वास्तविक है या अनुपलब्ध।')}</strong>{' '}
                  {t('No placeholder values, no invented statistics, no simulated results.', 'कोई प्लेसहोल्डर मान, कोई गढ़े आँकड़े, कोई नकली परिणाम नहीं।')}
                </li>
                <li>
                  <strong>{t('Every conclusion shows its basis.', 'हर निष्कर्ष अपना आधार दिखाता है।')}</strong>{' '}
                  {t('Findings, chart, evidence table, limitations and sources are published together.', 'निष्कर्ष, चार्ट, साक्ष्य तालिका, सीमाएँ और स्रोत साथ दिखते हैं।')}
                </li>
                <li>
                  <strong>{t('Every limit is spoken out loud.', 'हर सीमा खुलकर बताई जाती है।')}</strong>{' '}
                  {t('No causal claims from local trends, no forecasts, no habitability labels.', 'स्थानीय प्रवृत्तियों से कोई कारण-दावा नहीं, कोई भविष्यवाणी नहीं, कोई निवास-योग्यता लेबल नहीं।')}
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-label={t('Design pillars', 'डिज़ाइन स्तंभ')}>
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.title} className="card min-w-0 p-4">
                <h3 className="flex items-center gap-2 text-[0.9rem] font-semibold">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent-strong">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  {pillar.title}
                </h3>
                <p className="mt-2 text-[0.78rem] leading-relaxed text-ink-soft">{pillar.body}</p>
              </article>
            );
          })}
        </section>

        <section className="grid gap-3 lg:grid-cols-2">
          <div className="card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Info size={16} className="text-warn" aria-hidden="true" /> {t('What ASTRION is not', 'ASTRION क्या नहीं है')}
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-[0.82rem] leading-relaxed text-ink-soft">
              {notList.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-line/60 bg-surface-2/60 px-3 py-2 text-[0.74rem] leading-relaxed text-ink-soft">
              <WifiOff size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              {t(
                'Both datasets and all imagery are bundled. After load, charts, investigations and missions work offline. Only three optional lookups use the network: the explicit live climate range, current weather, and the opt-in ISS tracker. No accounts, ads, analytics or third-party scripts.',
                'दोनों डेटासेट और सभी चित्र बंडल हैं। लोड के बाद चार्ट, जाँचें और मिशन ऑफ़लाइन चलते हैं। केवल तीन वैकल्पिक जाँचें नेटवर्क उपयोग करती हैं: स्पष्ट लाइव जलवायु अवधि, वर्तमान मौसम, और ऑप्ट-इन ISS ट्रैकर। कोई खाता, विज्ञापन, एनालिटिक्स या तृतीय-पक्ष स्क्रिप्ट नहीं।',
              )}
            </p>
          </div>

          <div className="card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Cpu size={16} className="text-accent-2" aria-hidden="true" /> {t('How it is built', 'यह कैसे बना है')}
            </h2>
            <ul className="mt-2.5 grid gap-1.5 text-[0.78rem] leading-relaxed text-ink-soft sm:grid-cols-2">
              <li>
                <strong className="text-ink">React + TypeScript + Vite</strong> — {t('static site with hash routing for GitHub Pages.', 'हैश रूटिंग वाली स्टैटिक साइट, GitHub Pages के लिए।')}
              </li>
              <li>
                <strong className="text-ink">Three.js</strong> — {t('interactive globe with bundled NASA Blue Marble and Earth at Night textures.', 'बंडल NASA Blue Marble और Earth at Night बनावटों के साथ इंटरैक्टिव ग्लोब।')}
              </li>
              <li>
                <strong className="text-ink">Recharts + D3-scale</strong> — {t('accessible SVG charts with summaries, tables and PNG export.', 'सारांश, तालिकाओं और PNG निर्यात के साथ सुलभ SVG चार्ट।')}
              </li>
              <li>
                <strong className="text-ink">Zustand + localStorage</strong> — {t('preferences, reports, notebooks and recents stored on this device only.', 'प्राथमिकताएँ, रिपोर्टें, नोटबुक और हाल की गतिविधि केवल इसी डिवाइस पर।')}
              </li>
              <li>
                <strong className="text-ink">Papa Parse</strong> — {t('local CSV preview; nothing is uploaded.', 'स्थानीय CSV झलक; कुछ अपलोड नहीं होता।')}
              </li>
              <li>
                <strong className="text-ink">Vitest + Playwright</strong> — {t('unit tests for every calculation and rule, end-to-end tests on desktop and mobile.', 'हर गणना और नियम के यूनिट परीक्षण, डेस्कटॉप व मोबाइल पर एंड-टू-एंड परीक्षण।')}
              </li>
            </ul>
            <p className="mt-2.5 text-[0.7rem] leading-relaxed text-ink-soft">
              {t(
                'No paid services, no premium dependencies, no external AI APIs. Fonts (Manrope, Inter, IBM Plex Mono) are bundled under the SIL Open Font License; icons come from Lucide (ISC License).',
                'कोई सशुल्क सेवा, प्रीमियम निर्भरता या बाहरी AI API नहीं। फ़ॉन्ट (Manrope, Inter, IBM Plex Mono) SIL Open Font License के अंतर्गत बंडल हैं; आइकन Lucide (ISC License) से हैं।',
              )}
            </p>
          </div>
        </section>

        {/* Team */}
        <section className="card overflow-hidden p-0" aria-labelledby="team-heading">
          <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
            <div className="science-scene p-5 sm:p-6">
              <div className="relative">
                <p className="mb-1.5 flex items-center gap-1.5 text-[0.64rem] font-bold uppercase tracking-[0.12em] text-[#9ec7ea]">
                  <Users size={13} aria-hidden="true" />
                  {t('The team', 'टीम')}
                </p>
                <h2 id="team-heading" className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {t('Built by The Disruptors 404', 'द डिसरप्टर्स 404 द्वारा निर्मित')}
                </h2>
                <p className="mt-2 text-[0.82rem] leading-relaxed text-white/72">
                  {t(
                    'ASTRION is The Disruptors 404’s entry for ATLAS Hackathon 2026, challenge SC5 — Climate and Space Data Explorer. Built as a static, zero-budget educational product: no paid APIs, no external AI service, no accounts, and no hidden data pipeline.',
                    'ASTRION, द डिसरप्टर्स 404 की ATLAS हैकाथॉन 2026, चुनौती SC5 — क्लाइमेट और स्पेस डेटा एक्सप्लोरर — के लिए प्रविष्टि है। स्टैटिक, शून्य-बजट शैक्षिक उत्पाद: कोई सशुल्क API, बाहरी AI सेवा, खाता या छिपी डेटा पाइपलाइन नहीं।',
                  )}
                </p>
                <dl className="mt-4 flex flex-wrap gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                    <dt className="text-[0.6rem] font-semibold uppercase tracking-wide text-white/55">{t('Challenge', 'चुनौती')}</dt>
                    <dd className="mt-0.5 text-[0.8rem] font-semibold text-white">SC5 · {t('Climate & Space', 'जलवायु और अंतरिक्ष')}</dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                    <dt className="text-[0.6rem] font-semibold uppercase tracking-wide text-white/55">{t('Event', 'आयोजन')}</dt>
                    <dd className="mt-0.5 text-[0.8rem] font-semibold text-white">ATLAS Hackathon 2026</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div className="bg-surface p-5 sm:p-6">
              <p className="section-label mb-1">{t('How we worked', 'हमने कैसे काम किया')}</p>
              <h2 className="text-base font-bold tracking-tight">{t('Our build methodology', 'हमारी निर्माण पद्धति')}</h2>
              <ol className="mt-2.5 space-y-2 text-[0.8rem] leading-relaxed text-ink-soft">
                {[
                  t(
                    'Start from frozen public snapshots (Open-Meteo ERA5 and NASA Exoplanet Archive PSCompPars), recording retrieval dates and attribution.',
                    'स्थिर सार्वजनिक स्नैपशॉट (Open-Meteo ERA5 और NASA Exoplanet Archive PSCompPars) से शुरुआत, प्राप्ति तिथि और श्रेय दर्ज करते हुए।',
                  ),
                  t(
                    'Compute every displayed number in one tested engine, keeping missing values as null and never as zero.',
                    'हर दिखाई जाने वाली संख्या एक परीक्षित इंजन में निकालें, अनुपलब्ध मानों को null रखें, शून्य कभी नहीं।',
                  ),
                  t(
                    'Apply thresholds written down and tested on both sides of every boundary, then label conclusions plainly.',
                    'लिखी और हर सीमा के दोनों ओर परीक्षित सीमाएँ लागू करें, फिर निष्कर्ष स्पष्ट रूप से वर्गीकृत करें।',
                  ),
                  t(
                    'Show missing information, limitations and sources with every result; keep current weather, the ISS tracker and illustrative imagery separate from scientific evidence.',
                    'हर परिणाम के साथ अनुपलब्ध जानकारी, सीमाएँ और स्रोत दिखाएँ; वर्तमान मौसम, ISS ट्रैकर और उदाहरणात्मक चित्रों को वैज्ञानिक साक्ष्य से अलग रखें।',
                  ),
                ].map((item, index) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="step-dot mt-0.5 shrink-0 bg-surface-2 text-ink-soft" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
              <Link to="/sources" className="btn btn-secondary btn-sm mt-3">
                <BookMarked size={14} aria-hidden="true" />
                {t('Sources, formulas and asset credits', 'स्रोत, सूत्र और चित्र श्रेय')}
              </Link>
            </div>
          </div>
        </section>

        {/* Credits */}
        <section className="card p-4 sm:p-5" aria-labelledby="credits-heading">
          <h2 id="credits-heading" className="flex items-center gap-2 text-base font-bold">
            <HeartHandshake size={17} className="text-accent" aria-hidden="true" /> {t('Credits and data attribution', 'श्रेय और डेटा एट्रिब्यूशन')}
          </h2>
          <div className="mt-2.5 grid gap-3 text-[0.78rem] leading-relaxed text-ink-soft md:grid-cols-2 xl:grid-cols-4">
            <div>
              <p className="font-semibold text-ink">{t('Climate data', 'जलवायु डेटा')}</p>
              <p className="mt-0.5">
                Weather data by Open-Meteo.com (CC BY 4.0). Underlying reanalysis: ERA5, Copernicus Climate Change Service (C3S) / ECMWF. Contains modified Copernicus Climate Change Service information. Neither Open-Meteo nor ECMWF endorses ASTRION.
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink">{t('Exoplanet data', 'बाह्यग्रह डेटा')}</p>
              <p className="mt-0.5">
                Data from the NASA Exoplanet Archive, California Institute of Technology, PSCompPars table via the TAP service. NASA Exoplanet Archive does not endorse ASTRION. Cite the archive and the original discovery papers when reusing values.
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <ImageIcon size={13} aria-hidden="true" /> {t('Visual assets', 'दृश्य सामग्री')}
              </p>
              <p className="mt-0.5">
                {t(
                  'Earth globe textures: NASA Blue Marble / NASA EOSDIS GIBS and NASA Earth at Night (Black Marble) / NASA Earth Observatory & Scientific Visualization Studio. Space backdrop: JWST “Cosmic Cliffs” (NASA, ESA, CSA, STScI). Planet spheres are procedural illustrations, not photographs. The navy ASTRION brand mark is the team-supplied logo reference, redrawn as SVG. No data-agency logo or endorsement is implied.',
                  'पृथ्वी ग्लोब बनावटें: NASA Blue Marble / NASA EOSDIS GIBS और NASA Earth at Night (Black Marble) / NASA Earth Observatory व Scientific Visualization Studio। अंतरिक्ष पृष्ठभूमि: JWST “Cosmic Cliffs” (NASA, ESA, CSA, STScI)। ग्रहों के गोले प्रक्रियात्मक चित्रण हैं, फ़ोटो नहीं। नेवी ASTRION ब्रांड चिह्न टीम द्वारा दिया गया संदर्भ लोगो है, SVG में पुनः बनाया गया। किसी डेटा एजेंसी का लोगो या समर्थन निहित नहीं।',
                )}
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink">{t('Optional live lookups', 'वैकल्पिक लाइव जाँच')}</p>
              <p className="mt-0.5">
                {t(
                  'Current weather: Open-Meteo forecast API (model-derived, not a sensor). ISS position: wheretheiss.at, an independent community service, not NASA. Both are optional and never used as evidence in the reasoning engine.',
                  'वर्तमान मौसम: Open-Meteo पूर्वानुमान API (मॉडल-आधारित, सेंसर नहीं)। ISS स्थिति: wheretheiss.at, स्वतंत्र सामुदायिक सेवा, NASA नहीं। दोनों वैकल्पिक हैं और तर्क इंजन में साक्ष्य के रूप में कभी उपयोग नहीं होते।',
                )}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-[0.68rem] leading-relaxed text-ink-soft">
            {t(
              'Full provenance — source URLs, creators, rights, retrieval dates and modifications — is in public/assets/ATTRIBUTION.json and docs/ASSET_CREDITS.md.',
              'पूरा स्रोत विवरण — स्रोत URL, निर्माता, अधिकार, प्राप्ति तिथि और संशोधन — public/assets/ATTRIBUTION.json और docs/ASSET_CREDITS.md में है।',
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/evidence" className="btn btn-primary btn-sm">
              {t('Open the Evidence Engine', 'साक्ष्य इंजन खोलें')} <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/missions" className="btn btn-secondary btn-sm">
              {t('Start a mission', 'मिशन शुरू करें')}
            </Link>
            <Link to="/datasets" className="btn btn-ghost btn-sm">
              {t('Browse datasets', 'डेटासेट देखिए')}
            </Link>
          </div>
        </section>

        <p className="text-center text-[0.68rem] text-ink-soft">
          {t('ASTRION — Earth & Space Observatory · Scientific Intelligence & Discovery Lab · By The Disruptors 404 · Built for ATLAS Hackathon 2026 (SC5) · Free and open educational project', 'ASTRION — वैज्ञानिक बुद्धिमत्ता और खोज लैब · द डिसरप्टर्स 404 द्वारा · ATLAS हैकाथॉन 2026 (SC5) के लिए निर्मित · मुफ़्त और खुला शैक्षिक प्रोजेक्ट')}
        </p>
      </div>
    </div>
  );
}
