/**
 * Desk research only. Every number below was checked against the source it links to (December 2026).
 * It supports the group's own interviews. It does not replace them.
 */
export interface Source {
  id: string;
  text: string;
  url: string;
  pubmed?: boolean;
}

export const SOURCES: Source[] = [
  {
    id: 'patel',
    text: "Patel MJ and others (2013). Patients' insight of interpreting prescriptions and drug labels. PLoS One 8(6): e65019. Aga Khan University Hospital, Karachi.",
    url: 'https://doi.org/10.1371/journal.pone.0065019',
    pubmed: true,
  },
  {
    id: 'clayton',
    text: 'Clayton M and others (2012). Improving illiterate patients understanding and adherence to discharge medications. BMJ Quality Improvement Reports 1(1). Services Hospital, Lahore.',
    url: 'https://doi.org/10.1136/bmjquality.u496.w167',
    pubmed: true,
  },
  {
    id: 'mourad',
    text: 'Mourad N and others (2023). Comprehension of prescription orders with and without pictograms. BMC Public Health 23: 1926. Lebanon.',
    url: 'https://doi.org/10.1186/s12889-023-16856-5',
    pubmed: true,
  },
  {
    id: 'mahmood',
    text: 'Mahmood S and others (2020). Non-adherence to prescribed antihypertensives in Islamabad. Patient Preference and Adherence 14: 73-85.',
    url: 'https://doi.org/10.2147/PPA.S235517',
    pubmed: true,
  },
  {
    id: 'khan',
    text: 'Khan A and others (2024). Factors contributing to lack of adherence to antihypertensive medications, Nishtar Hospital, Multan. Cureus 16(9): e69396.',
    url: 'https://doi.org/10.7759/cureus.69396',
    pubmed: true,
  },
  {
    id: 'noreen',
    text: 'Noreen N and others (2023). Determinants of adherence to antihypertension medications, Islamabad. Preventing Chronic Disease 20: E42.',
    url: 'https://doi.org/10.5888/pcd20.220231',
    pubmed: true,
  },
  {
    id: 'omer',
    text: 'Omer S and others (2021). Management of medicine shortages in the community pharmacy of Pakistan. Int J Environ Res Public Health 18(20): 10665.',
    url: 'https://doi.org/10.3390/ijerph182010665',
    pubmed: true,
  },
  {
    id: 'shah',
    text: 'Shah SSAM and others (2016). Quality of drug stores: storage practices and regulatory compliance in Karachi. Pak J Med Sci 32(5): 1071-1076.',
    url: 'https://doi.org/10.12669/pjms.325.9705',
    pubmed: true,
  },
  { id: 'cohen', text: 'Cohen MR (2003). The 2-Week Itch. AHRQ Patient Safety Network.', url: 'https://psnet.ahrq.gov/web-mm/2-week-itch' },
  {
    id: 'paul',
    text: 'Paul S and others (2023). Weakly supervised information extraction from inscrutable handwritten document images. ICDAR 2023, arXiv 2306.06823.',
    url: 'https://arxiv.org/abs/2306.06823',
  },
  {
    id: 'ums',
    text: 'AHRQ. Explicit and standardized prescription medicine instructions (morning, noon, evening, bedtime).',
    url: 'https://www.ahrq.gov/health-literacy/improve/pharmacy/instructions.html',
  },
];

export interface Finding {
  problem: string;
  evidence: { text: string; from: string }[];
  answer: string;
  see: string;
}

export const FINDINGS: Finding[] = [
  {
    problem: 'People cannot decode the dose, even educated people',
    evidence: [
      {
        text: 'In Karachi, among 137 graduates only 33% understood OD (once a day), 21% understood BD (twice a day) and 31% understood SOS (when needed).',
        from: 'patel',
      },
      {
        text: 'In Lahore, only 5% to 12% of patients who could not read were able to follow their handwritten discharge prescription. A form with pictures raised this to 23% to 35%.',
        from: 'clayton',
      },
      { text: 'Among 1,848 people in Lebanon, instructions with pictures were understood better than written ones.', from: 'mourad' },
    ],
    answer:
      'Every dose is shown as a medicine strip with a sun or moon, a plain word, Urdu script and a Listen button. Times follow the simple four-part day recommended by AHRQ.',
    see: '/patient',
  },
  {
    problem: 'Handwriting is misread, by people and by machines',
    evidence: [
      {
        text: 'Mix-ups between names that look or sound alike made up about 15% of reports to the US medication error programme.',
        from: 'cohen',
      },
      {
        text: 'A Google Research team found that doctors often write only the first few letters clearly, and that most remaining machine errors come from very similar medicine names.',
        from: 'paul',
      },
    ],
    answer:
      'The app never saves a reading on its own. The line cut from the paper sits above what was read, unsure fields turn amber, close names are offered, and each medicine must be agreed one by one.',
    see: '/patient/add',
  },
  {
    problem: 'Doses are missed, more so when there are many',
    evidence: [
      {
        text: 'In Islamabad, 279 of 741 patients with high blood pressure (37.7%) were not taking their medicine as prescribed.',
        from: 'mahmood',
      },
      { text: 'In Multan, adherence was lower with older age, complicated schedules, several doses a day and higher cost.', from: 'khan' },
    ],
    answer:
      'One strip per day instead of many boxes, alarms that also work without internet through the phone calendar, and a warning before tablets run out.',
    see: '/patient/reminders',
  },
  {
    problem: 'Cost decides whether people take their medicine',
    evidence: [
      {
        text: 'In a study of 450 patients in Islamabad, 49.6% could not afford their monthly medicine, and not affording it went together with not taking it.',
        from: 'noreen',
      },
    ],
    answer:
      'Stores are compared by the total for the whole prescription. A cheaper brand is only shown with the same salt and strength, and only the pharmacist can approve it.',
    see: '/patient/find',
  },
  {
    problem: 'Medicines run short and people walk from store to store',
    evidence: [
      {
        text: '31 community pharmacists in Lahore, Multan and Dera Ghazi Khan said shortages were frequent. Keeping inventories and suggesting alternatives were their most common responses.',
        from: 'omer',
      },
    ],
    answer:
      "Patients see stock before they leave home and can keep it aside for two hours. The order opens on the store's billing screen with one press.",
    see: '/store/billing',
  },
  {
    problem: 'Many small stores work without strong checks',
    evidence: [
      {
        text: 'Of 1,003 drug stores surveyed in Karachi in 2013, 4.1% met the legal requirements and 12% had a qualified person at work.',
        from: 'shah',
      },
    ],
    answer:
      'The system does the checking: expired batches cannot be billed, the oldest batch is sold first, prescription medicines need a tick, and every stock correction needs a reason.',
    see: '/store/stock',
  },
];

export const EXTRAS: { name: string; prevents: string; see: string }[] = [
  {
    name: 'Reading confidence with a cut-out of the paper',
    prevents: 'A wrong medicine or dose being saved without anyone noticing',
    see: '/patient/add',
  },
  {
    name: 'Whole-prescription price',
    prevents: 'Choosing a store that is cheap for one medicine but does not have the rest',
    see: '/patient/find',
  },
  {
    name: 'Same-salt choice that a pharmacist must approve',
    prevents: 'Going home empty-handed, or changing a brand without advice',
    see: '/patient/find',
  },
  { name: 'Keep aside for two hours, with a code', prevents: 'Reaching the store after the last strip was sold', see: '/patient/find' },
  {
    name: 'Clash warnings with a safer time',
    prevents: 'Double doses of one salt, and medicines that block each other',
    see: '/patient/add',
  },
  {
    name: 'Running-out warning and phone calendar alarms',
    prevents: 'Stopping halfway because the tablets finished or the app was closed',
    see: '/patient/reminders',
  },
  {
    name: 'Oldest batch first, expired batches blocked',
    prevents: 'Selling expired medicine and throwing away stock',
    see: '/store/stock',
  },
  {
    name: 'Live stock between two phones',
    prevents: 'Travelling for a strip that was sold a minute ago, and two counters selling the same last strip',
    see: '/live',
  },
  { name: 'Offline billing with a waiting list', prevents: 'Losing sales or records when the internet drops', see: '/store' },
  { name: 'A record of every stock change', prevents: 'Stock going missing with no explanation', see: '/store/activity' },
  {
    name: 'Dose times printed on the receipt in Urdu',
    prevents: 'Forgetting how to take the medicine after leaving the counter',
    see: '/store/billing',
  },
];

export const RIVALS: { name: string; url: string; good: string; missing: string }[] = [
  {
    name: 'Dawaai',
    url: 'https://dawaai.pk/prescription',
    good: 'Orders medicine for home delivery. You upload the prescription and a pharmacist calls you to confirm.',
    missing: 'Its prescription page does not mention dose reminders or comparing neighbourhood stores.',
  },
  {
    name: 'Medisafe',
    url: 'https://medisafe.com/help/',
    good: 'Strong reminders, refill alerts and interaction warnings for people who enter their medicines.',
    missing: 'We found no price or stock from local stores, so it helps after you have the medicine, not before.',
  },
  {
    name: 'Oscar POS',
    url: 'https://oscar.pk/solutions/pharmacy',
    good: 'Billing, batch and expiry tracking and stock for pharmacies in Pakistan.',
    missing: 'Every feature listed is for the store. Nothing shows patients their dose or the live stock.',
  },
];

export const DIFFERENCE =
  'These products each solve one part. In Nuskha the same prescription travels the whole way: the paper becomes a dose strip, the strip becomes a shopping list, the list becomes an order at a nearby store, the order becomes a bill, and the bill updates the stock that the next patient sees.';

export const LIMITS: string[] = [
  'Fast handwriting is often read wrongly. The reader is good with printed and neat writing. That is why checking is a required step.',
  'Stores, stock, prices and past bills are made up. Brand names, salts and strengths are real.',
  'Connected phones share one practice store through a link, and anyone with that link can see and change it. A real service would need a sign-in for each store, and patients would only receive what the store publishes.',
  'Pop-up reminders work while the site is open. The calendar alarms cover the time when it is closed.',
  'Only a few well-known clashes are checked. No warning does not mean two medicines are safe together.',
];
