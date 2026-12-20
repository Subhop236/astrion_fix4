/**
 * Deterministic explanation templates for the exoplanet investigations.
 * English and Hindi, at beginner, student and advanced levels.
 */
import type { Classification, ExplanationLevel, Language } from '../../types';
import { num } from './helpers';

const n1 = (v: number) => num(v, 1);
const n2 = (v: number) => num(v, 2);
const n0 = (v: number) => num(v, 0);

/* ------------------ Investigation 4: Earth-sized planets ------------------ */

export interface EarthSizedFacts {
  totalPlanets: number;
  totalWithRadius: number;
  nEarth: number;
  withMass: number;
  massEstimated: number;
  withEqTemp: number;
  missingEqTemp: number;
  medianEqTemp: number | null;
  minEqTemp: number | null;
  maxEqTemp: number | null;
  inRangeCount: number;
  pctInRange: number | null;
  earthEqTemp: number;
  classification: Classification;
}

export function explainEarthSized(f: EarthSizedFacts, level: ExplanationLevel, lang: Language): string[] {
  const hasTemp = f.withEqTemp > 0 && f.minEqTemp !== null && f.maxEqTemp !== null && f.medianEqTemp !== null;
  const tempRangeEn = hasTemp
    ? `their equilibrium temperatures range from ${n0(f.minEqTemp!)} K to ${n0(f.maxEqTemp!)} K (median ${n0(f.medianEqTemp!)} K), compared with Earth's blackbody reference of ${f.earthEqTemp} K`
    : 'equilibrium temperatures are mostly not reported';
  const tempRangeHi = hasTemp
    ? `इनके संतुलन तापमान ${n0(f.minEqTemp!)} K से ${n0(f.maxEqTemp!)} K तक हैं (माध्यिका ${n0(f.medianEqTemp!)} K), जबकि पृथ्वी का ब्लैकबॉडी संदर्भ ${f.earthEqTemp} K है`
    : 'अधिकांश के संतुलन तापमान उपलब्ध नहीं हैं';

  if (f.classification === 'insufficient_data') {
    return lang === 'hi'
      ? ['इस जाँच के लिए पर्याप्त बाह्यग्रह डेटा उपलब्ध नहीं है।']
      : ['There is not enough exoplanet data in the snapshot to run this investigation.'];
  }

  if (lang === 'hi') {
    const base = `‘पृथ्वी के आकार का’ होने का अर्थ केवल यह है कि ग्रह की त्रिज्या पृथ्वी की त्रिज्या की 0.8 से 1.4 गुना के बीच है। स्नैपशॉट में त्रिज्या वाले ${n0(f.totalWithRadius)} ग्रहों में से ${n0(f.nEarth)} इस आकार-सीमा में हैं। ये सभी पृथ्वी जैसे नहीं हैं: ${tempRangeHi}।`;
    const countSentence = hasTemp
      ? `जिन ${n0(f.withEqTemp)} ग्रहों का संतुलन तापमान उपलब्ध है, उनमें से केवल ${n0(f.inRangeCount)} (${n1(f.pctInRange ?? 0)}%) 200 K से 350 K के बीच आते हैं।`
      : '';
    const massSentence = `इनमें से ${n0(f.massEstimated)} ग्रहों का द्रव्यमान द्रव्यमान–त्रिज्या संबंध (mass–radius relationship) से अनुमानित है, सीधे मापा नहीं गया।`;
    if (level === 'beginner') {
      return [base, `${countSentence} केवल आकार से यह नहीं पता चलता कि कोई ग्रह पृथ्वी जैसा है या नहीं।`];
    }
    if (level === 'student') {
      return [
        base,
        countSentence,
        massSentence,
        `संतुलन तापमान बताता है कि ग्रह अपने तारे से कितनी ऊर्जा प्राप्त करता है। समान आकार होने पर भी अलग-अलग ग्रहों को मिलने वाली ऊर्जा बहुत अलग हो सकती है, इसलिए आकार अकेला यह तय नहीं करता कि ग्रह पृथ्वी जैसा है।`,
      ];
    }
    return [
      base,
      countSentence,
      massSentence,
      `संतुलन तापमान एक ब्लैकबॉडी गणना है जो वायुमंडल, परावर्तन (albedo) और सतह की स्थितियों को शामिल नहीं करती; यह निवास-योग्यता (habitability) का माप नहीं है। 200–350 K की सीमा भी ASTRION की वर्णनात्मक श्रेणी है, निवास-योग्यता का दावा नहीं।`,
      `यह सारांश आर्काइव की अनिश्चितताओं को नहीं जोड़ता; ${n0(f.missingEqTemp)} पृथ्वी-आकार के ग्रहों का संतुलन तापमान अनुपलब्ध है। स्नैपशॉट में ${n0(f.totalPlanets)} ग्रह हैं और यह एक बढ़ता हुआ संग्रह है जिसमें खोज-विधियों का पक्षपात (detection bias) है। निष्कर्ष: पृथ्वी के आकार के बाह्यग्रह अनिवार्य रूप से पृथ्वी जैसे होते हैं — यह दावा चयनित साक्ष्यों से समर्थित नहीं है।`,
    ];
  }

  const base = `Being "Earth-sized" only means that a planet's radius is between 0.8 and 1.4 times Earth's radius. Of the ${n0(f.totalWithRadius)} planets in the snapshot with a radius value, ${n0(f.nEarth)} fall in this size range. They are not all like Earth: ${tempRangeEn}.`;
  const countSentence = hasTemp
    ? `Only ${n0(f.inRangeCount)} of the ${n0(f.withEqTemp)} Earth-sized planets with an equilibrium temperature estimate (${n1(f.pctInRange ?? 0)}%) fall between 200 K and 350 K.`
    : '';
  const massSentence = `For ${n0(f.massEstimated)} of these ${n0(f.nEarth)} planets, the archive mass is estimated from a mass–radius relationship rather than measured directly.`;

  if (level === 'beginner') {
    return [
      base,
      `${countSentence} Size alone cannot tell us whether a planet is Earth-like.`,
    ];
  }
  if (level === 'student') {
    return [
      base,
      countSentence,
      massSentence,
      'Equilibrium temperature describes how much energy a planet receives from its star. Planets of the same size can receive very different amounts of energy, so radius alone does not tell us what conditions are like on a planet.',
    ];
  }
  return [
    base,
    countSentence,
    massSentence,
    'Equilibrium temperature is a blackbody estimate that ignores an atmosphere, reflectivity (albedo) and surface conditions; it is not a habitability measure. The 200–350 K band is a descriptive ASTRION range used for this comparison, not a claim that planets inside it are habitable.',
    `This summary does not propagate archive measurement uncertainties, and equilibrium temperature is not reported for ${n0(f.missingEqTemp)} Earth-sized planets. The snapshot contains ${n0(f.totalPlanets)} planets and is an evolving compilation shaped by detection biases. Conclusion: the claim that Earth-sized exoplanets are necessarily Earth-like is not supported by the selected evidence.`,
  ];
}

/* ----------------------- Investigation 5: TRAPPIST-1 ---------------------- */

export interface TrappistPlanetFact {
  name: string;
  radius: number | null;
  mass: number | null;
  period: number | null;
  insolation: number | null;
  eqTemp: number | null;
}

export interface TrappistFacts {
  planets: TrappistPlanetFact[];
  n: number;
  radiusMin: number | null;
  radiusMax: number | null;
  massMin: number | null;
  massMax: number | null;
  periodMin: number | null;
  periodMax: number | null;
  insolMin: number | null;
  insolMax: number | null;
  eqTempMin: number | null;
  eqTempMax: number | null;
  hottestName: string | null;
  coolestName: string | null;
  earthPeriod: number;
  earthEqTemp: number;
  classification: Classification;
}

export function explainTrappist(f: TrappistFacts, level: ExplanationLevel, lang: Language): string[] {
  if (f.classification === 'insufficient_data' || f.n === 0) {
    return lang === 'hi'
      ? ['स्नैपशॉट में TRAPPIST-1 प्रणाली के ग्रह उपलब्ध नहीं हैं।']
      : ['The TRAPPIST-1 planets are not available in the snapshot.'];
  }
  const rMin = n2(f.radiusMin ?? 0);
  const rMax = n2(f.radiusMax ?? 0);
  const pMin = n2(f.periodMin ?? 0);
  const pMax = n2(f.periodMax ?? 0);
  const tMin = n1(f.eqTempMin ?? 0);
  const tMax = n1(f.eqTempMax ?? 0);
  const iMin = n2(f.insolMin ?? 0);
  const iMax = n2(f.insolMax ?? 0);
  const e = f.planets.find((p) => p.name === 'TRAPPIST-1 e') ?? null;
  const b = f.planets.find((p) => p.name === 'TRAPPIST-1 b') ?? null;

  if (lang === 'hi') {
    const base = `आर्काइव में TRAPPIST-1 प्रणाली के ${f.n} ग्रह दर्ज हैं। इनकी त्रिज्या पृथ्वी की त्रिज्या की ${rMin} से ${rMax} गुना के बीच है, यानी सभी छोटे चट्टानी आकार के हैं। इनकी परिक्रमा अवधि ${pMin} दिन से ${pMax} दिन तक है और संतुलन तापमान ${tMin} K से ${tMax} K तक। सबसे गर्म ग्रह ${f.hottestName ?? '—'} और सबसे ठंडा ${f.coolestName ?? '—'} है।`;
    if (level === 'beginner') {
      return [
        base,
        `सभी ग्रह पृथ्वी से बहुत तेज़ी से अपने तारे का चक्कर लगाते हैं — पृथ्वी को एक चक्कर में ${n1(f.earthPeriod)} दिन लगते हैं। आकार छोटा होने पर भी हर ग्रह को अपने तारे से अलग मात्रा में ऊर्जा मिलती है।`,
      ];
    }
    if (level === 'student') {
      return [
        base,
        `इन्हें अपने तारे से मिलने वाली ऊर्जा (incident stellar flux) पृथ्वी को मिलने वाली ऊर्जा की ${iMin} से ${iMax} गुना है — यानी सबसे भीतरी और सबसे बाहरी ग्रह के बीच लगभग ${n0((f.insolMax ?? 0) / (f.insolMin || 1))} गुना का अंतर है।${e && e.eqTemp !== null ? ` TRAPPIST-1 e का संतुलन तापमान ${t1(e.eqTemp)} K है, जो पृथ्वी के ब्लैकबॉडी संदर्भ ${f.earthEqTemp} K के करीब है, परंतु यह इसकी निवास-योग्यता सिद्ध नहीं करता।` : ''}`,
        'ये सभी ग्रह एक छोटे, ठंडे तारे के बहुत करीब हैं, इसलिए उनकी परिक्रमा अवधि दिनों में मापी जाती है, वर्षों में नहीं।',
      ];
    }
    return [
      base,
      `त्रिज्या का परास ${rMin}–${rMax} R⊕, द्रव्यमान का परास ${n2(f.massMin ?? 0)}–${n2(f.massMax ?? 0)} M⊕, घटना फ्लक्स ${iMin}–${iMax} S⊕ और संतुलन तापमान ${tMin}–${tMax} K है। सबसे भीतरी ग्रह ${b?.name ?? '—'} सबसे अधिक विकिरण प्राप्त करता है${b?.insolation != null ? ` (${n2(b.insolation)} S⊕)` : ''}।`,
      `संतुलन तापमान ब्लैकबॉडी अनुमान है जो वायुमंडल और परावर्तन को छोड़ देता है; निवास-योग्यता का दावा नहीं किया जाता। मान PSCompPars समग्र तालिका से हैं, जिनकी अनिश्चितताएँ यहाँ नहीं जोड़ी गईं। परिक्रमा चित्रण में कक्षाएँ वृत्ताकार और योजनाबद्ध मानी गई हैं।`,
    ];
  }

  const base = `The archive lists ${f.n} planets in the TRAPPIST-1 system. Their radii range from ${rMin} to ${rMax} times Earth's radius — all are small, rocky-sized worlds. Their orbital periods range from ${pMin} days to ${pMax} days, and their equilibrium temperatures range from ${tMin} K to ${tMax} K. ${f.hottestName ?? 'The innermost planet'} is the hottest and ${f.coolestName ?? 'the outermost planet'} is the coolest.`;

  if (level === 'beginner') {
    return [
      base,
      `All of these planets orbit their star much faster than Earth orbits the Sun — Earth takes ${n1(f.earthPeriod)} days for one orbit. Even though they are all small, each planet receives a different amount of energy from its star.`,
    ];
  }
  if (level === 'student') {
    const ratio = (f.insolMax ?? 0) / (f.insolMin || 1);
    return [
      base,
      `The incident stellar flux they receive ranges from ${iMin} to ${iMax} times the flux Earth receives — roughly a ${n0(ratio)}-fold difference between the innermost and outermost planet.${e && e.eqTemp !== null ? ` TRAPPIST-1 e has an equilibrium temperature of ${n1(e.eqTemp)} K, close to Earth's blackbody reference of ${f.earthEqTemp} K, but that alone does not show it is habitable.` : ''}`,
      'All seven orbit a small, cool star at close range, which is why their orbital periods are measured in days rather than years.',
    ];
  }
  return [
    base,
    `Radius spans ${rMin}–${rMax} R⊕, mass ${n2(f.massMin ?? 0)}–${n2(f.massMax ?? 0)} M⊕, incident flux ${iMin}–${iMax} S⊕ and equilibrium temperature ${tMin}–${tMax} K. The innermost planet, ${b?.name ?? '—'}, receives the most radiation${b?.insolation != null ? ` (${n2(b.insolation)} S⊕)` : ''}.`,
    'Equilibrium temperature is a blackbody estimate that ignores an atmosphere and albedo; no habitability claim is made. Values come from the composite PSCompPars table and their uncertainties are not propagated here. The orbital illustration is schematic and assumes circular orbits.',
  ];
}

const t1 = (v: number) => num(v, 1);

/* -------------------- Investigation 6: shorter periods -------------------- */

export interface ShorterPeriodPlanetFact {
  name: string;
  period: number;
  shorter: boolean;
}

export interface ShorterPeriodFacts {
  planets: ShorterPeriodPlanetFact[];
  selectedCount: number;
  withPeriod: number;
  missingNames: string[];
  nShorter: number;
  pctShorter: number | null;
  shortest: ShorterPeriodPlanetFact | null;
  longest: ShorterPeriodPlanetFact | null;
  earthPeriod: number;
  classification: Classification;
}

export function explainShorterPeriod(f: ShorterPeriodFacts, level: ExplanationLevel, lang: Language): string[] {
  if (f.classification === 'insufficient_data' || f.withPeriod === 0) {
    return lang === 'hi'
      ? ['चयनित ग्रहों में से किसी का भी परिक्रमा काल दर्ज नहीं है, इसलिए इस प्रश्न का उत्तर नहीं दिया जा सकता।']
      : ['None of the selected planets has a reported orbital period, so this question cannot be answered from the selected data.'];
  }
  const pct = n1(f.pctShorter ?? 0);
  const eP = n2(f.earthPeriod);
  const shorterNames = f.planets.filter((p) => p.shorter).map((p) => p.name);
  const longerNames = f.planets.filter((p) => !p.shorter).map((p) => p.name);

  if (lang === 'hi') {
    const base = `आपने ${f.selectedCount} ग्रह चुने। इनमें से ${f.withPeriod} का परिक्रमा काल आर्काइव में दर्ज है। इनमें से ${f.nShorter} ग्रह (${pct}%) पृथ्वी से तेज़ी से अपने तारे का चक्कर लगाते हैं — उनका परिक्रमा काल पृथ्वी के ${eP} दिन से कम है।`;
    const names = shorterNames.length > 0 ? `ये हैं: ${shorterNames.join(', ')}।` : '';
    const longer = longerNames.length > 0 ? `पृथ्वी से धीमे ग्रह: ${longerNames.join(', ')}।` : '';
    if (level === 'beginner') {
      return [base, `${names} ${longer} कम परिक्रमा काल का अर्थ है कि ग्रह अपने तारे का एक चक्कर कम समय में पूरा करता है।`];
    }
    if (level === 'student') {
      const miss = f.missingNames.length > 0 ? `${f.missingNames.join(', ')} का परिक्रमा काल उपलब्ध नहीं है, इसलिए उन्हें उत्तर में शामिल नहीं किया जा सका।` : 'सभी चयनित ग्रहों का परिक्रमा काल उपलब्ध था।';
      return [base, `${names} ${longer}`, miss, 'परिक्रमा काल केवल यह बताता है कि ग्रह अपने तारे का कितनी तेज़ी से चक्कर लगाता है; यह ग्रह के आकार, तापमान या निवास-योग्यता के बारे में अपने आप कुछ नहीं बताता।'];
    }
    return [
      base,
      `${names} ${longer}`,
      f.missingNames.length > 0 ? `परिक्रमा काल अनुपलब्ध: ${f.missingNames.join(', ')}।` : 'सभी चयनित ग्रहों का परिक्रमा काल उपलब्ध था।',
      `पृथ्वी का परिक्रमा काल ${eP} दिन (1 खगोलीय इकाई) एक संदर्भ स्थिरांक है। यह परिणाम केवल आपके चुने हुए ग्रहों पर लागू होता है, सभी बाह्यग्रहों पर नहीं; खोज विधियाँ छोटी परिक्रमा अवधि वाले ग्रहों के प्रति अधिक संवेदनशील हैं, इसलिए संग्रह में उनकी संख्या अधिक दिखती है। अनिश्चितताएँ यहाँ नहीं जोड़ी गईं।`,
    ];
  }

  const base = `You selected ${f.selectedCount} planet${f.selectedCount === 1 ? '' : 's'}. ${f.withPeriod} of them have a reported orbital period. ${f.nShorter} of those ${f.withPeriod} (${pct}%) orbit their star faster than Earth does — their orbital period is shorter than Earth's ${eP} days.`;
  const names = shorterNames.length > 0 ? `Shorter than Earth: ${shorterNames.join(', ')}.` : '';
  const longer = longerNames.length > 0 ? `Longer than Earth: ${longerNames.join(', ')}.` : '';

  if (level === 'beginner') {
    return [base, `${names} ${longer} A shorter orbital period means the planet completes one trip around its star in less time.`];
  }
  if (level === 'student') {
    const miss = f.missingNames.length > 0 ? `No orbital period is reported for ${f.missingNames.join(', ')}, so ${f.missingNames.length === 1 ? 'it was' : 'they were'} left out of the count.` : 'All selected planets had a reported orbital period.';
    return [
      base,
      `${names} ${longer}`,
      miss,
      'Orbital period only tells us how fast a planet circles its star; by itself it says nothing about the planet’s size, temperature or habitability.',
    ];
  }
  return [
    base,
    `${names} ${longer}`,
    f.missingNames.length > 0 ? `Missing orbital period: ${f.missingNames.join(', ')}.` : 'All selected planets had a reported orbital period.',
    `Earth's period of ${eP} days (1 astronomical unit) is a reference constant. This result applies only to the planets you selected, not to all exoplanets; discovery methods are more sensitive to short-period planets, so catalogue counts are not a fair census. Measurement uncertainties are not propagated.${f.shortest && f.longest ? ` The shortest reported period is ${f.shortest.name} (${n2(f.shortest.period)} days); the longest is ${f.longest.name} (${n2(f.longest.period)} days).` : ''}`,
  ];
}
