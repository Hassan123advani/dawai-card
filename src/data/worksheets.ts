/** Blank working papers for each stage of the assignment. Nothing here is filled in, on purpose. */
export type Part =
  | { kind: 'lines'; labels: string[] }
  | { kind: 'table'; head: string[]; rows: string[]; tall?: 'tall' | 'xtall'; widths?: string[] }
  | { kind: 'frames'; count: number; label: string }
  | { kind: 'list'; items: string[] };

export interface Worksheet {
  id: string;
  stage: 'Empathize' | 'Define' | 'Ideate' | 'Prototype' | 'Test';
  title: string;
  how: string;
  copies?: string;
  parts: Part[];
}

const blank = (n: number) => Array.from({ length: n }, () => '');
const count = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

export const WORKSHEETS: Worksheet[] = [
  {
    id: 'guide',
    stage: 'Empathize',
    title: 'Interview guide',
    how: 'Ask permission first. Ask about real events, then ask why. Do not show or mention the app.',
    parts: [
      {
        kind: 'list',
        items: [
          'Tell me about the last time a doctor gave you a prescription. What happened after you left the clinic?',
          'How did you know when to take each medicine? Can you show me?',
          'Tell me about a time a dose was missed or taken twice. What happened?',
          'Walk me through the last time you bought medicine. How many stores did you go to, and why?',
          'What do you do when a medicine is not available, or costs too much?',
          'For store staff: tell me about the last time a medicine expired or ran out. How did you find out?',
          'For store staff: walk me through a busy hour at the counter. What slows you down?',
          'Follow up every answer with: Why? What did you do then?',
        ],
      },
      { kind: 'lines', labels: ['Our own extra questions'] },
    ],
  },
  {
    id: 'notes',
    stage: 'Empathize',
    title: 'Interview notes',
    how: 'One page per person. Write their exact words, and what you saw them do.',
    copies: 'Print at least 5',
    parts: [
      {
        kind: 'lines',
        labels: [
          'First name or code',
          'Date and place',
          'Who they are (age group, work, whose medicine they manage)',
          'Permission given for notes, photo or recording',
        ],
      },
      {
        kind: 'table',
        head: ['Question', 'Exact words', 'What we saw them do'],
        rows: blank(6),
        tall: 'tall',
        widths: ['25%', '45%', '30%'],
      },
    ],
  },
  {
    id: 'empathy',
    stage: 'Empathize',
    title: 'Empathy map',
    how: "Fill it only with things people really said or did. Write the person's code next to each quote.",
    parts: [
      { kind: 'table', head: ['Says', 'Thinks'], rows: blank(2), tall: 'xtall' },
      { kind: 'table', head: ['Does', 'Feels'], rows: blank(2), tall: 'xtall' },
    ],
  },
  {
    id: 'affinity',
    stage: 'Define',
    title: 'Affinity map',
    how: 'One finding per note. Group notes that belong together, then name the group.',
    parts: [{ kind: 'table', head: ['Theme 1:', 'Theme 2:', 'Theme 3:', 'Theme 4:'], rows: blank(5), tall: 'tall' }],
  },
  {
    id: 'persona',
    stage: 'Define',
    title: 'Persona and problem statement',
    how: 'Build the person from your interviews, not from imagination.',
    parts: [
      {
        kind: 'table',
        head: ['About the person', 'From which interviews'],
        rows: ['Name, age, work', 'A normal day', 'Goals', 'Troubles', 'Phone and reading skills', 'Their own words'],
        tall: 'tall',
      },
      { kind: 'lines', labels: ['User', 'needs a way to', 'because (insight from the interviews)'] },
    ],
  },
  {
    id: 'journey',
    stage: 'Define',
    title: 'Journey today and 5 Whys',
    how: 'Draw what happens now, without any app. Mark the most painful step, then ask why five times.',
    parts: [
      { kind: 'table', head: ['Step', 'What they do', 'How they feel', 'Pain (1 to 5)'], rows: blank(6), tall: 'tall' },
      { kind: 'lines', labels: ['Biggest pain', 'Why 1', 'Why 2', 'Why 3', 'Why 4', 'Why 5, the root cause'] },
    ],
  },
  {
    id: 'ideas',
    stage: 'Ideate',
    title: 'How might we, and 20 ideas',
    how: "Do not judge while listing. Build on each other's ideas.",
    parts: [
      { kind: 'lines', labels: ['How might we', 'How might we', 'How might we'] },
      { kind: 'table', head: ['No.', 'Idea', 'Whose idea'], rows: count(20), widths: ['10%', '65%', '25%'] },
    ],
  },
  {
    id: 'matrix',
    stage: 'Ideate',
    title: 'Idea selection matrix',
    how: 'Score the three best ideas from 1 to 5, then write why the winner won.',
    parts: [
      {
        kind: 'table',
        head: ['Idea', 'Novelty', 'Usefulness to the user', 'Social impact', 'Feasibility', 'Total'],
        rows: blank(3),
        tall: 'tall',
        widths: ['35%', '12%', '17%', '13%', '13%', '10%'],
      },
      { kind: 'lines', labels: ['We chose', 'because', 'Existing solutions we compared', 'What ours does differently'] },
    ],
  },
  {
    id: 'storyboard',
    stage: 'Prototype',
    title: 'Storyboard',
    how: 'Six to eight frames: the person, the problem, the moment they use the product, and how life is better after.',
    parts: [{ kind: 'frames', count: 8, label: 'What happens' }],
  },
  {
    id: 'wireframes',
    stage: 'Prototype',
    title: 'Wireframes with user comments',
    how: 'Sketch each main screen by hand. Show them to one user and write what you changed.',
    parts: [
      { kind: 'frames', count: 6, label: 'Screen, and what the user said' },
      { kind: 'lines', labels: ['Shown to (code) and date', 'What we changed after their comments'] },
    ],
  },
  {
    id: 'watch',
    stage: 'Test',
    title: 'Watching sheet for a user test',
    how: 'Give the task, then stay silent. Tick where they hesitate, go wrong or ask for help.',
    copies: 'Print at least 3',
    parts: [
      { kind: 'lines', labels: ['User code, date and place', 'Task given'] },
      {
        kind: 'table',
        head: ['Step', 'Did it alone', 'Hesitated', 'Made a mistake', 'Asked for help', 'Notes'],
        rows: ['Open the app', 'Add the prescription', 'Check the reading', 'Save', 'Find a store', 'Keep it aside'],
        widths: ['22%', '12%', '12%', '14%', '14%', '26%'],
      },
    ],
  },
  {
    id: 'change',
    stage: 'Test',
    title: 'Before and after',
    how: 'Make at least one improvement because of what a user did or said. Paste a picture of both.',
    parts: [
      { kind: 'lines', labels: ['What the user did or said (code)', 'What we changed'] },
      { kind: 'frames', count: 2, label: 'Before on the left, after on the right' },
    ],
  },
];
