export type PrincipleKey =
  'visibility' | 'feedback' | 'affordance' | 'consistency' | 'simplicity' | 'hierarchy' | 'error' | 'accessibility';

export interface Principle {
  key: PrincipleKey;
  name: string;
  /** The assignment's own wording. */
  means: string;
  /** Where to see it, and what to do on that page before taking the picture. */
  places: { where: string; path: string; shot: string }[];
}

export const PRINCIPLES: Principle[] = [
  {
    key: 'visibility',
    name: 'Visibility',
    means: 'The user can see what is possible and what to do next',
    places: [
      {
        where: 'Today: the next dose, its time and its button are the first thing on the page',
        path: '/patient',
        shot: 'Add a practice prescription first, then open Today.',
      },
      {
        where: 'Adding a prescription: four numbered steps show where you are',
        path: '/patient/add',
        shot: 'Open the page. The steps are at the top.',
      },
      {
        where: 'Store screen: online or offline, and how many changes are waiting, always in view',
        path: '/store',
        shot: 'Turn on "Practice offline" in the dark bar.',
      },
      {
        where: 'Connected phones: a chip at the top shows how many are joined, and turns amber when the connection is lost',
        path: '/live',
        shot: 'Press "Show my code" and join with a second phone.',
      },
    ],
  },
  {
    key: 'feedback',
    name: 'Feedback',
    means: 'Every action gets a clear response, such as a message, sound or colour change',
    places: [
      {
        where: 'Pressing a pill: it pops out, turns into a green tick, clicks, and a message offers Undo',
        path: '/patient',
        shot: 'Press a pill that is due now.',
      },
      {
        where: 'Reading the paper: a moving line and a progress bar while the picture is read',
        path: '/patient/add',
        shot: 'Choose a practice paper and capture during reading.',
      },
      {
        where: 'Finishing a bill: the receipt opens with the bill number and change to return',
        path: '/store/billing',
        shot: 'Add Panadol, then press "Take payment".',
      },
    ],
  },
  {
    key: 'affordance',
    name: 'Affordance',
    means: 'Things look like what they do: a button looks pressable',
    places: [
      {
        where: 'Medicine strip: pills sit in raised bubbles, so people press them like a real strip',
        path: '/patient',
        shot: 'Open Today with medicines saved.',
      },
      {
        where: 'Buttons have a solid lower edge and sink when pressed',
        path: '/',
        shot: 'Open the home page. Try pressing the numbers on the paper.',
      },
    ],
  },
  {
    key: 'consistency',
    name: 'Consistency',
    means: 'The same colours, words and icons mean the same thing everywhere',
    places: [
      {
        where: 'Green is done, amber is check, red is stop, for patients and for the store',
        path: '/store/stock',
        shot: 'Open Stock. Compare its labels with Find medicine.',
      },
      {
        where: 'Sun, moon and the Urdu word for each time look the same on every screen and on paper',
        path: '/patient/medicines',
        shot: 'Open Medicines, then compare with Today.',
      },
    ],
  },
  {
    key: 'simplicity',
    name: 'Simplicity',
    means: 'Only what the user needs for the task is shown',
    places: [
      {
        where: 'Find medicine: one total for the whole prescription instead of a price list to add up',
        path: '/patient/find',
        shot: 'Save a practice prescription first.',
      },
      { where: 'Billing: search, bill, pay. Everything else is on another page', path: '/store/billing', shot: 'Open Billing.' },
    ],
  },
  {
    key: 'hierarchy',
    name: 'Visual hierarchy',
    means: 'The most important item stands out through size, contrast or position',
    places: [
      {
        where: 'Today: the next dose is the only dark block and has the largest text',
        path: '/patient',
        shot: 'Open Today with medicines saved.',
      },
      { where: "Dashboard: today's sales is the largest number on the page", path: '/store', shot: 'Open the store dashboard.' },
    ],
  },
  {
    key: 'error',
    name: 'Error prevention',
    means: 'Mistakes are hard to make and easy to undo',
    places: [
      {
        where: 'Checking the reading: the cut-out from the paper sits above what was read, and unsure fields are amber',
        path: '/patient/add',
        shot: 'Read the handwritten practice paper.',
      },
      {
        where: 'Two medicines with the same salt, or taken too close together, raise a warning before saving',
        path: '/patient/add',
        shot: 'Read "Cold and body pain" or "Sugar, blood pressure and thyroid".',
      },
      {
        where: 'Billing: more than the stock cannot be sold, expired batches are blocked, and a bill can be cancelled',
        path: '/store/billing',
        shot: 'Try to add more strips than are in stock.',
      },
    ],
  },
  {
    key: 'accessibility',
    name: 'Accessibility',
    means: 'Readable text, strong contrast and local language or icons where users need them',
    places: [
      {
        where: 'Every dose has an icon, English or Roman Urdu, and Urdu script. "Listen" reads it aloud',
        path: '/patient',
        shot: 'Switch the language to Roman Urdu first.',
      },
      {
        where: 'Bigger text button, letters designed for weak eyesight, full keyboard use',
        path: '/',
        shot: 'Press the "Aa" button at the top.',
      },
    ],
  },
];

/** Marks an element so the inspector can point at it. The note says what the principle does here. */
export const dp = (key: PrincipleKey, note: string) => ({ 'data-dp': key, 'data-dp-note': note });
