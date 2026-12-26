/**
 * Medicine pairs the app warns about. Kept short on purpose: only pairs with a public source.
 * The app never changes a dose. It says what to ask, and may suggest another time for a supplement.
 * No warning on screen does NOT mean two medicines are safe together. The UI says this too.
 */
export interface ClashRule {
  id: string;
  /** Matched against the salt (generic) of each medicine. */
  a: RegExp;
  b: RegExp;
  kind: 'ask' | 'gap';
  /** For 'gap': hours A must come before B, or after B. */
  beforeB?: number;
  afterB?: number;
  say: { en: string; ru: string };
  source: { name: string; url: string };
}

const NSAID = /ibuprofen|mefenamic|aspirin/i;

export const CLASH_RULES: ClashRule[] = [
  {
    id: 'thyroid-calcium',
    a: /levothyroxine/i,
    b: /calcium|zinc/i,
    kind: 'gap',
    beforeB: 4,
    afterB: 4,
    say: {
      en: 'Calcium and minerals stop the thyroid medicine from working fully. Keep them at least 4 hours apart.',
      ru: 'Calcium aur minerals thyroid ki dawai ka asar kam kar dete hain. Dono mein kam az kam 4 ghante ka farq rakhein.',
    },
    source: {
      name: 'Drugs.com, calcium carbonate and levothyroxine',
      url: 'https://www.drugs.com/drug-interactions/calcium-carbonate-with-synthroid-464-0-1463-869.html',
    },
  },
  {
    id: 'cipro-calcium',
    a: /ciprofloxacin/i,
    b: /calcium|zinc/i,
    kind: 'gap',
    beforeB: 2,
    afterB: 6,
    say: {
      en: 'Calcium and zinc block this antibiotic. Take the antibiotic 2 hours before them, or 6 hours after.',
      ru: 'Calcium aur zinc is antibiotic ko rokte hain. Antibiotic un se 2 ghante pehle ya 6 ghante baad lein.',
    },
    source: {
      name: 'ConsumerMedSafety.org (ISMP), calcium supplements',
      url: 'https://www.consumermedsafety.org/safety-articles/calcium-supplements-and-certain-medicines-should-be-taken-a-few-hours-apart',
    },
  },
  {
    id: 'cipro-thyroid',
    a: /ciprofloxacin/i,
    b: /levothyroxine/i,
    kind: 'gap',
    beforeB: 6,
    afterB: 6,
    say: {
      en: 'This antibiotic can weaken the thyroid medicine. Keep them 6 hours apart.',
      ru: 'Yeh antibiotic thyroid ki dawai ka asar kam kar sakti hai. Dono mein 6 ghante ka farq rakhein.',
    },
    source: {
      name: 'Medsafe New Zealand, Prescriber Update June 2022',
      url: 'https://medsafe.govt.nz/profs/PUArticles/June2022/Drug-drug-interaction-levothyroxine-ciprofloxacin.html',
    },
  },
  {
    id: 'warfarin-metronidazole',
    a: /warfarin/i,
    b: /metronidazole/i,
    kind: 'ask',
    say: {
      en: 'Together these can cause serious bleeding. Speak to your doctor before taking both.',
      ru: 'Dono saath lene se khatarnak bleeding ho sakti hai. Dono lene se pehle doctor se baat karein.',
    },
    source: {
      name: 'HSE Ireland, metronidazole interactions',
      url: 'https://www.hse.ie/eng/services/list/2/gp/antibiotic-prescribing/drug-interactions/metronidazole.html',
    },
  },
  {
    id: 'warfarin-nsaid',
    a: /warfarin/i,
    b: NSAID,
    kind: 'ask',
    say: {
      en: 'A blood thinner with this painkiller raises the risk of bleeding. Speak to your doctor first.',
      ru: 'Khoon patla karne wali dawai ke sath yeh painkiller bleeding ka khatra barhata hai. Pehle doctor se baat karein.',
    },
    source: {
      name: 'NHS, taking ibuprofen with other medicines',
      url: 'https://www.nhs.uk/medicines/ibuprofen-for-adults/taking-ibuprofen-with-other-medicines-and-herbal-supplements',
    },
  },
  {
    id: 'two-nsaids',
    a: NSAID,
    b: NSAID,
    kind: 'ask',
    say: {
      en: 'These belong to the same painkiller family. Together they can hurt the stomach. Ask if you need both.',
      ru: 'Yeh dono ek hi qism ki painkiller hain. Saath lene se maide ko nuqsan ho sakta hai. Poochein ke dono zaroori hain ya nahi.',
    },
    source: {
      name: 'NHS, taking ibuprofen with other medicines',
      url: 'https://www.nhs.uk/medicines/ibuprofen-for-adults/taking-ibuprofen-with-other-medicines-and-herbal-supplements',
    },
  },
  {
    id: 'cipro-sulfonylurea',
    a: /ciprofloxacin/i,
    b: /glimepiride/i,
    kind: 'ask',
    say: {
      en: 'This antibiotic with this diabetes medicine can drop blood sugar too low. Ask your doctor how to watch for it.',
      ru: 'Yeh antibiotic sugar ki is dawai ke sath sugar bohat kam kar sakti hai. Doctor se poochein ke ehtiyat kaise karein.',
    },
    source: {
      name: 'ACP Diabetes Monthly, antibiotics and sulfonylureas',
      url: 'https://diabetes.acponline.org/archives/2014/09/12/1.htm',
    },
  },
];

/** Public advice about doubling one salt. Salts without a checked page show the warning without a link. */
export const SAME_SALT_SOURCES: { salt: RegExp; name: string; url: string }[] = [
  { salt: /paracetamol/i, name: 'NHS, paracetamol for adults', url: 'https://www.nhs.uk/medicines/paracetamol-for-adults/' },
  {
    salt: /ibuprofen|aspirin/i,
    name: 'NHS, taking ibuprofen with other medicines',
    url: 'https://www.nhs.uk/medicines/ibuprofen-for-adults/taking-ibuprofen-with-other-medicines-and-herbal-supplements',
  },
];
