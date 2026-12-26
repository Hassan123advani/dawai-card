export interface CheckItem {
  id: string;
  text: string;
  /** Filled by the app itself from saved forms. */
  auto?: 'feedback3' | 'formB';
  done?: 'app';
}

/** Taken from "What to submit" and the marking rubric in the assignment. */
export const CHECKLIST: { group: string; marks: string; items: CheckItem[] }[] = [
  {
    group: '1. Empathy and interviewing',
    marks: '3 marks',
    items: [
      { id: 'e1', text: 'Interviewed at least 5 people who really live with the problem' },
      { id: 'e2', text: 'Interview guide with open questions attached' },
      { id: 'e3', text: 'Notes from each interview, with exact words' },
      { id: 'e4', text: 'Empathy map built from real quotes' },
    ],
  },
  {
    group: '2. Problem discovery and definition',
    marks: '3 marks',
    items: [
      { id: 'd1', text: 'Affinity map' },
      { id: 'd2', text: 'One persona based on the interviews' },
      { id: 'd3', text: "Persona's journey today, painful points marked" },
      { id: 'd4', text: '5 Whys on the biggest pain point' },
      { id: 'd5', text: 'One problem statement that follows from the interviews' },
    ],
  },
  {
    group: '3. Ideation and novelty',
    marks: '3 marks',
    items: [
      { id: 'i1', text: 'At least 3 "How might we" questions' },
      { id: 'i2', text: 'At least 20 ideas, with a photo or screenshot' },
      { id: 'i3', text: 'Three ideas scored in the selection matrix' },
      { id: 'i4', text: 'Two or three existing solutions named, with what yours does differently' },
    ],
  },
  {
    group: '4. Working prototype and design principles',
    marks: '3 marks',
    items: [
      { id: 'p1', text: 'Working prototype that a user can finish without help', done: 'app' },
      { id: 'p2', text: 'At least 5 principles, each with a labelled screenshot in the report' },
    ],
  },
  {
    group: '5. Storyboard and wireframes',
    marks: '2 marks',
    items: [
      { id: 's1', text: 'Storyboard with 6 to 8 frames' },
      { id: 's2', text: 'Wireframes of every main screen' },
      { id: 's3', text: 'Wireframes shown to one user and revised, with the change recorded' },
    ],
  },
  {
    group: '6. End-user testing and feedback',
    marks: '2 marks',
    items: [
      { id: 't1', text: 'Form A completed by at least 3 end users', auto: 'feedback3' },
      { id: 't2', text: 'Feedback grid: what worked, what to improve, questions, new ideas' },
      { id: 't3', text: 'At least one improvement shown before and after' },
    ],
  },
  {
    group: '7. Social impact',
    marks: '2 marks',
    items: [{ id: 'c1', text: 'Half a page: who benefits, how many people, and what changes for them' }],
  },
  {
    group: '8. Individual contribution',
    marks: '2 marks each',
    items: [
      { id: 'b1', text: 'Form B filled for all three members', auto: 'formB' },
      { id: 'b2', text: 'Form B signed by hand by all three' },
      { id: 'b3', text: 'Each member can explain every stage in the live demonstration' },
    ],
  },
  {
    group: 'Seven videos in one Google Drive folder',
    marks: 'required',
    items: [
      { id: 'v1', text: '1 Empathize, 2 minutes' },
      { id: 'v2', text: '2 Define, 2 minutes' },
      { id: 'v3', text: '3 Ideate, 2 minutes' },
      { id: 'v4', text: '4 Prototype, 2 minutes' },
      { id: 'v5', text: '5 Test, 2 minutes' },
      { id: 'v6', text: '6 Storyboard, 1 to 2 minutes' },
      { id: 'v7', text: '7 Complete project, 5 to 6 minutes' },
      { id: 'v8', text: 'Instructor can open the folder link, checked from another account' },
      { id: 'v9', text: 'Folder link pasted on the first page of the report' },
    ],
  },
];
