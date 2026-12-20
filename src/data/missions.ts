/** Data-driven learning missions. Progress (hypothesis, answer, steps) is stored locally only. */

export interface MissionStep {
  id: string;
  text: string;
  textHi: string;
  route?: string;
  routeLabel?: string;
  routeLabelHi?: string;
}

export interface Mission {
  id: string;
  order: number;
  kind: 'climate' | 'space';
  minutes: number;
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi: string;
  goal: string;
  goalHi: string;
  steps: MissionStep[];
  hypothesisPrompt: string;
  hypothesisPromptHi: string;
  hypothesisPlaceholder: string;
  hypothesisPlaceholderHi: string;
  answerPrompt: string;
  answerPromptHi: string;
  answerPlaceholder: string;
  answerPlaceholderHi: string;
  tip: string;
  tipHi: string;
}

export const MISSIONS: Mission[] = [
  {
    id: 'warming-detective',
    order: 1,
    kind: 'climate',
    minutes: 12,
    title: 'City Warming Detective',
    titleHi: 'शहर की गर्माहट का जासूस',
    subtitle: 'Is your city getting warmer? Build an evidence-based answer.',
    subtitleHi: 'क्या आपका शहर गर्म हो रहा है? साक्ष्यों पर आधारित उत्तर बनाइए।',
    goal: 'Use a multi-decade temperature record to decide whether a city shows a clear warming or cooling trend, and explain what the evidence limits are.',
    goalHi: 'कई दशकों के तापमान रिकॉर्ड का उपयोग करके तय कीजिए कि किसी शहर में गर्म होने या ठंडा होने की स्पष्ट प्रवृत्ति है या नहीं, और साक्ष्यों की सीमाएँ समझाइए।',
    steps: [
      {
        id: 'run-city-a',
        text: 'Open the Guided Evidence Engine and run the temperature-trend question for your own city (or Jamshedpur) with at least 15 complete years.',
        textHi: 'निर्देशित साक्ष्य इंजन खोलिए और अपने शहर (या जमशेदपुर) के लिए कम से कम 15 पूर्ण वर्षों की अवधि में तापमान-प्रवृत्ति का प्रश्न चलाइए।',
        route: '/evidence?q=climate-temperature-trend',
        routeLabel: 'Open temperature investigation',
        routeLabelHi: 'तापमान जाँच खोलें',
      },
      {
        id: 'record-trend',
        text: 'Write down the slope per decade, the 95% confidence interval and the classification ASTRION gave.',
        textHi: 'प्रति दशक ढलान, 95% विश्वास अंतराल और ASTRION का वर्गीकरण लिखिए।',
      },
      {
        id: 'run-city-b',
        text: 'Run the same question for a second city and compare the two trends and their intervals.',
        textHi: 'किसी दूसरे शहर के लिए वही प्रश्न चलाइए और दोनों प्रवृत्तियों तथा उनके अंतरालों की तुलना कीजिए।',
        route: '/evidence?q=climate-temperature-trend',
        routeLabel: 'Run a second city',
        routeLabelHi: 'दूसरा शहर चलाएँ',
      },
      {
        id: 'check-extremes',
        text: 'In the Climate Lab, check the warmest year, coolest year and the 5-year moving average. Does one hot year change the overall conclusion?',
        textHi: 'क्लाइमेट लैब में सबसे गर्म वर्ष, सबसे ठंडा वर्ष और 5-वर्षीय चल औसत देखिए। क्या एक गर्म वर्ष समग्र निष्कर्ष बदलता है?',
        route: '/climate',
        routeLabel: 'Open Climate Lab',
        routeLabelHi: 'क्लाइमेट लैब खोलें',
      },
    ],
    hypothesisPrompt: 'Before you look: do you expect your city’s average temperature to have clearly increased, clearly decreased, or stayed about the same since 1991? Why?',
    hypothesisPromptHi: 'देखने से पहले: आपको क्या लगता है कि 1991 से आपके शहर का औसत तापमान स्पष्ट रूप से बढ़ा, घटा या लगभग वही रहा? क्यों?',
    hypothesisPlaceholder: 'I expect … because …',
    hypothesisPlaceholderHi: 'मुझे लगता है … क्योंकि …',
    answerPrompt: 'Write your evidence-based answer. Include at least one number from the result, the classification, and one thing the data cannot tell you.',
    answerPromptHi: 'साक्ष्यों पर आधारित अपना उत्तर लिखिए। परिणाम से कम से कम एक संख्या, वर्गीकरण, और एक बात जो डेटा नहीं बता सकता — अवश्य शामिल कीजिए।',
    answerPlaceholder: 'The evidence shows … It does not tell us …',
    answerPlaceholderHi: 'साक्ष्य दिखाते हैं … यह हमें नहीं बताता …',
    tip: 'A local warming trend does not tell us what caused it. Mentioning that limitation makes your answer stronger, not weaker.',
    tipHi: 'स्थानीय गर्म होने की प्रवृत्ति यह नहीं बताती कि इसका कारण क्या है। इस सीमा का उल्लेख आपके उत्तर को कमज़ोर नहीं, मज़बूत बनाता है।',
  },
  {
    id: 'rainfall-duel',
    order: 2,
    kind: 'climate',
    minutes: 12,
    title: 'Rainfall Duel',
    titleHi: 'वर्षा का मुक़ाबला',
    subtitle: 'Which of two cities really gets more rain — every year, or only on average?',
    subtitleHi: 'दो शहरों में से कौन वास्तव में अधिक वर्षा पाता है — हर वर्ष, या केवल औसतन?',
    goal: 'Compare annual rainfall totals for two cities, check whether the wetter city wins most years, and explain why totals are summed rather than averaged across days.',
    goalHi: 'दो शहरों की वार्षिक वर्षा कुल की तुलना कीजिए, जाँचिए कि अधिक वर्षा वाला शहर अधिकतर वर्षों में जीतता है या नहीं, और समझाइए कि दैनिक वर्षा को औसत करने के बजाय जोड़ा क्यों जाता है।',
    steps: [
      {
        id: 'run-compare',
        text: 'Run the rainfall-comparison question for two cities of your choice (for example Jamshedpur and Ranchi) over at least 10 years.',
        textHi: 'अपनी पसंद के दो शहरों (जैसे जमशेदपुर और राँची) के लिए कम से कम 10 वर्षों की अवधि में वर्षा-तुलना का प्रश्न चलाइए।',
        route: '/evidence?q=climate-rainfall-compare',
        routeLabel: 'Open rainfall comparison',
        routeLabelHi: 'वर्षा तुलना खोलें',
      },
      {
        id: 'check-wetter-years',
        text: 'Look at the “Wetter years” finding: how many shared years did the wetter city win? Did it win most of them?',
        textHi: '“अधिक वर्षा वाले वर्ष” वाला निष्कर्ष देखिए: अधिक गीले शहर ने कितने साझा वर्षों में जीत हासिल की? क्या उसने अधिकतर वर्षों में जीता?',
      },
      {
        id: 'monthly-cycle',
        text: 'Open the Climate Lab monthly view for both cities. Which months bring most of the rain, and how much of the yearly total falls in the monsoon (June–September)?',
        textHi: 'दोनों शहरों के लिए क्लाइमेट लैब का मासिक दृश्य खोलिए। सबसे अधिक वर्षा किन महीनों में होती है, और वार्षिक कुल का कितना हिस्सा मानसून (जून–सितंबर) में गिरता है?',
        route: '/climate',
        routeLabel: 'Open Climate Lab',
        routeLabelHi: 'क्लाइमेट लैब खोलें',
      },
      {
        id: 'test-one-year',
        text: 'Change the period to a single year. Does the classification change? Why should a single year not settle a “which city is wetter” question?',
        textHi: 'अवधि को केवल एक वर्ष कर दीजिए। क्या वर्गीकरण बदलता है? एक वर्ष से “कौन सा शहर अधिक गीला है” का निर्णय क्यों नहीं होना चाहिए?',
      },
    ],
    hypothesisPrompt: 'Before you look: which of your two cities do you expect to receive more annual rainfall? Do you expect it to win most individual years too?',
    hypothesisPromptHi: 'देखने से पहले: आपके दोनों शहरों में से आपको किसमें अधिक वार्षिक वर्षा होने की अपेक्षा है? क्या आपको लगता है कि वह अधिकतर अलग-अलग वर्षों में भी जीतेगा?',
    hypothesisPlaceholder: 'I expect … to be wetter because …',
    hypothesisPlaceholderHi: 'मुझे अपेक्षा है कि … अधिक गीला होगा क्योंकि …',
    answerPrompt: 'State which city is wetter according to the selected years, give the mean totals, the number of wetter years and the classification. Add one limitation.',
    answerPromptHi: 'चयनित वर्षों के अनुसार बताइए कि कौन सा शहर अधिक गीला है, औसत कुल, अधिक गीले वर्षों की संख्या और वर्गीकरण दीजिए। एक सीमा भी जोड़िए।',
    answerPlaceholder: 'According to … years of data, …',
    answerPlaceholderHi: '… वर्षों के डेटा के अनुसार, …',
    tip: 'Rainfall is computed by adding up daily totals for each year first. Averaging daily rainfall would give a very different (and wrong) number.',
    tipHi: 'वर्षा की गणना पहले प्रत्येक वर्ष की दैनिक वर्षा को जोड़कर की जाती है। दैनिक वर्षा का औसत लेने से बहुत अलग (और गलत) संख्या मिलेगी।',
  },
  {
    id: 'baseline-shift',
    order: 3,
    kind: 'climate',
    minutes: 12,
    title: 'Baseline Shift',
    titleHi: 'आधार बदलाव',
    subtitle: 'An anomaly is only as meaningful as the baseline it is measured against.',
    subtitleHi: 'विसंगति उतनी ही सार्थक होती है जितना उसका आधार।',
    goal: 'Measure a recent temperature anomaly against two different baselines and explain why the same recent period can have two different anomaly values.',
    goalHi: 'दो अलग-अलग आधारों के सापेक्ष हाल की तापमान विसंगति मापिए और समझाइए कि एक ही हाल की अवधि की दो अलग-अलग विसंगति क्यों हो सकती है।',
    steps: [
      {
        id: 'run-default-baseline',
        text: 'Run the baseline-anomaly question for your city with baseline 1991–2020 and recent period 2014–2025. Record the anomaly and the share of recent years above the baseline.',
        textHi: 'अपने शहर के लिए आधार 1991–2020 और हाल की अवधि 2014–2025 के साथ आधार-विसंगति का प्रश्न चलाइए। विसंगति और आधार से ऊपर हाल के वर्षों का अनुपात लिखिए।',
        route: '/evidence?q=climate-baseline-anomaly',
        routeLabel: 'Open baseline investigation',
        routeLabelHi: 'आधार जाँच खोलें',
      },
      {
        id: 'change-baseline',
        text: 'Change the baseline to 2001–2010 and keep the recent period the same. What happens to the anomaly value and to the classification?',
        textHi: 'आधार बदलकर 2001–2010 कीजिए और हाल की अवधि वही रखिए। विसंगति के मान और वर्गीकरण में क्या बदलाव आता है?',
      },
      {
        id: 'try-short-recent',
        text: 'Try a recent period of only 3 years. What does ASTRION say, and why?',
        textHi: 'हाल की अवधि केवल 3 वर्ष कीजिए। ASTRION क्या कहता है, और क्यों?',
      },
      {
        id: 'explain-baseline',
        text: 'In one or two sentences, explain why every anomaly must be reported together with its baseline.',
        textHi: 'एक-दो वाक्यों में समझाइए कि हर विसंगति के साथ उसका आधार क्यों बताना आवश्यक है।',
      },
    ],
    hypothesisPrompt: 'Before you look: if the baseline is changed to a more recent decade, do you expect the recent-period anomaly to get larger, smaller or stay the same? Explain your reasoning.',
    hypothesisPromptHi: 'देखने से पहले: यदि आधार को हाल के दशक में बदला जाए, तो आपको हाल की अवधि की विसंगति बड़ी, छोटी या वही रहने की अपेक्षा है? अपना तर्क बताइए।',
    hypothesisPlaceholder: 'I expect the anomaly to … because the baseline …',
    hypothesisPlaceholderHi: 'मुझे अपेक्षा है कि विसंगति … क्योंकि आधार …',
    answerPrompt: 'Report both anomalies, both classifications, and explain in your own words why a baseline must always be stated.',
    answerPromptHi: 'दोनों विसंगतियाँ, दोनों वर्गीकरण बताइए, और अपने शब्दों में समझाइए कि आधार क्यों हमेशा बताना चाहिए।',
    answerPlaceholder: 'With baseline 1991–2020 the anomaly is … With baseline 2001–2010 it is …',
    answerPlaceholderHi: 'आधार 1991–2020 के साथ विसंगति … है। आधार 2001–2010 के साथ यह … है।',
    tip: 'A positive anomaly means “warmer than the chosen baseline”, not “unusually hot” in any absolute sense.',
    tipHi: 'धनात्मक विसंगति का अर्थ है “चुने गए आधार से अधिक गर्म”, न कि किसी निरपेक्ष अर्थ में “असामान्य रूप से गर्म”।',
  },
  {
    id: 'earth-sized-not-earth-like',
    order: 4,
    kind: 'space',
    minutes: 14,
    title: 'Earth-sized ≠ Earth-like',
    titleHi: 'पृथ्वी-आकार ≠ पृथ्वी-जैसा',
    subtitle: 'Test a common claim against 6,000+ real exoplanets.',
    subtitleHi: '6,000 से अधिक वास्तविक बाह्यग्रहों के सामने एक आम दावे की परीक्षा कीजिए।',
    goal: 'Examine Earth-sized planets in the NASA archive and decide whether a radius like Earth’s is enough to call a planet Earth-like.',
    goalHi: 'NASA आर्काइव में पृथ्वी-आकार के ग्रहों की जाँच कीजिए और तय कीजिए कि क्या पृथ्वी जैसी त्रिज्या किसी ग्रह को पृथ्वी जैसा कहने के लिए पर्याप्त है।',
    steps: [
      {
        id: 'run-earth-sized',
        text: 'Run the “Earth-sized exoplanets” question in the Guided Evidence Engine. Read all three explanation levels if you can.',
        textHi: 'निर्देशित साक्ष्य इंजन में “पृथ्वी के आकार के बाह्यग्रह” वाला प्रश्न चलाइए। हो सके तो तीनों व्याख्या-स्तर पढ़िए।',
        route: '/evidence?q=space-earth-sized',
        routeLabel: 'Open Earth-sized investigation',
        routeLabelHi: 'पृथ्वी-आकार जाँच खोलें',
      },
      {
        id: 'explore-space-lab',
        text: 'In the Space Lab, filter to Earth-sized planets (radius 0.8–1.4 R⊕). Sort or scan the equilibrium temperatures: how hot and how cold do they get?',
        textHi: 'स्पेस लैब में पृथ्वी-आकार के ग्रहों (त्रिज्या 0.8–1.4 R⊕) तक फ़िल्टर कीजिए। संतुलन तापमान देखिए: ये कितने गर्म और कितने ठंडे तक जाते हैं?',
        route: '/space?minRadius=0.8&maxRadius=1.4',
        routeLabel: 'Open filtered Space Lab',
        routeLabelHi: 'फ़िल्टर किया स्पेस लैब खोलें',
      },
      {
        id: 'check-mass',
        text: 'Open three Earth-sized planets and check the “mass provenance” label. For how many is the mass estimated from a mass–radius relationship rather than measured?',
        textHi: 'तीन पृथ्वी-आकार के ग्रह खोलिए और “द्रव्यमान स्रोत” देखिए। कितनों का द्रव्यमान मापा नहीं, बल्कि द्रव्यमान–त्रिज्या संबंध से अनुमानित है?',
      },
      {
        id: 'list-missing',
        text: 'List two kinds of information that would be needed before calling any planet “Earth-like”, and check that ASTRION’s dataset does not contain them.',
        textHi: 'किसी ग्रह को “पृथ्वी जैसा” कहने से पहले आवश्यक दो प्रकार की जानकारी लिखिए, और जाँचिए कि ASTRION के डेटासेट में वे नहीं हैं।',
      },
    ],
    hypothesisPrompt: 'Before you look: out of every 10 Earth-sized planets in the archive, how many do you think have an equilibrium temperature between 200 K and 350 K? Make a guess and say why.',
    hypothesisPromptHi: 'देखने से पहले: आर्काइव के प्रत्येक 10 पृथ्वी-आकार के ग्रहों में से कितनों का संतुलन तापमान 200 K से 350 K के बीच होगा? अनुमान लगाइए और कारण बताइए।',
    hypothesisPlaceholder: 'I guess about … out of 10, because …',
    hypothesisPlaceholderHi: 'मेरा अनुमान है लगभग 10 में से … , क्योंकि …',
    answerPrompt: 'Is the claim “Earth-sized exoplanets are necessarily Earth-like” supported? Quote the temperature range, the 200–350 K count and the classification.',
    answerPromptHi: 'क्या “पृथ्वी के आकार के बाह्यग्रह अनिवार्य रूप से पृथ्वी जैसे होते हैं” दावा समर्थित है? तापमान परास, 200–350 K की संख्या और वर्गीकरण उद्धृत कीजिए।',
    answerPlaceholder: 'The claim is … because the archive shows …',
    answerPlaceholderHi: 'दावा … है क्योंकि आर्काइव दिखाता है …',
    tip: 'Equilibrium temperature is a blackbody estimate. It is not a surface temperature and it does not tell you whether a planet is habitable.',
    tipHi: 'संतुलन तापमान एक ब्लैकबॉडी अनुमान है। यह सतह का तापमान नहीं है और यह नहीं बताता कि ग्रह निवास-योग्य है या नहीं।',
  },
  {
    id: 'trappist-tour',
    order: 5,
    kind: 'space',
    minutes: 12,
    title: 'TRAPPIST-1 Tour',
    titleHi: 'TRAPPIST-1 भ्रमण',
    subtitle: 'Seven small planets, one cool star — and a 29-fold difference in starlight.',
    subtitleHi: 'सात छोटे ग्रह, एक ठंडा तारा — और तारे की रोशनी में 29 गुना का अंतर।',
    goal: 'Compare the seven TRAPPIST-1 planets and explain how orbital position relates to the starlight and equilibrium temperature they receive.',
    goalHi: 'TRAPPIST-1 के सात ग्रहों की तुलना कीजिए और समझाइए कि कक्षीय स्थिति उन्हें मिलने वाली रोशनी और संतुलन तापमान से कैसे जुड़ी है।',
    steps: [
      {
        id: 'run-trappist',
        text: 'Run the TRAPPIST-1 question in the Guided Evidence Engine and study the orbit schematic and temperature chart.',
        textHi: 'निर्देशित साक्ष्य इंजन में TRAPPIST-1 वाला प्रश्न चलाइए और कक्षा-चित्रण तथा तापमान चार्ट का अध्ययन कीजिए।',
        route: '/evidence?q=space-trappist-differences',
        routeLabel: 'Open TRAPPIST-1 investigation',
        routeLabelHi: 'TRAPPIST-1 जाँच खोलें',
      },
      {
        id: 'compare-order',
        text: 'Write the planets in order from shortest to longest orbital period. Is equilibrium temperature also in order? What about radius?',
        textHi: 'ग्रहों को सबसे कम से सबसे अधिक परिक्रमा काल के क्रम में लिखिए। क्या संतुलन तापमान भी उसी क्रम में है? त्रिज्या का क्या?',
      },
      {
        id: 'flux-gap',
        text: 'Find the incident stellar flux for the innermost and outermost planet. Roughly how many times more starlight does the innermost planet receive?',
        textHi: 'सबसे भीतरी और सबसे बाहरी ग्रह का आपतित तारकीय फ्लक्स निकालिए। सबसे भीतरी ग्रह लगभग कितने गुना अधिक तारे की रोशनी पाता है?',
      },
      {
        id: 'no-habitability',
        text: 'TRAPPIST-1 e has an equilibrium temperature close to Earth’s blackbody reference. Write one sentence explaining why that does not prove it is habitable.',
        textHi: 'TRAPPIST-1 e का संतुलन तापमान पृथ्वी के ब्लैकबॉडी संदर्भ के करीब है। एक वाक्य में समझाइए कि यह निवास-योग्यता सिद्ध क्यों नहीं करता।',
      },
    ],
    hypothesisPrompt: 'Before you look: all seven TRAPPIST-1 planets are roughly Earth-sized. Do you expect their equilibrium temperatures to be similar or very different? Explain.',
    hypothesisPromptHi: 'देखने से पहले: TRAPPIST-1 के सातों ग्रह लगभग पृथ्वी-आकार के हैं। आपको उनके संतुलन तापमान समान होंगे या बहुत अलग? समझाइए।',
    hypothesisPlaceholder: 'I expect their temperatures to be … because …',
    hypothesisPlaceholderHi: 'मुझे अपेक्षा है कि उनके तापमान … होंगे क्योंकि …',
    answerPrompt: 'Describe how the TRAPPIST-1 planets differ in orbital period, incident flux and equilibrium temperature, and state one thing the data cannot tell you.',
    answerPromptHi: 'TRAPPIST-1 के ग्रह परिक्रमा काल, आपतित फ्लक्स और संतुलन तापमान में कैसे भिन्न हैं, बताइए, और एक बात लिखिए जो डेटा नहीं बता सकता।',
    answerPlaceholder: 'The innermost planet … while the outermost …',
    answerPlaceholderHi: 'सबसे भीतरी ग्रह … जबकि सबसे बाहरी …',
    tip: 'The orbit diagram is schematic and assumes circular orbits. It shows relative orbital periods, not true scale.',
    tipHi: 'कक्षा-चित्रण योजनाबद्ध है और कक्षाएँ वृत्ताकार मानता है। यह सापेक्ष परिक्रमा काल दिखाता है, वास्तविक पैमाना नहीं।',
  },
];

export const MISSION_BY_ID: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
