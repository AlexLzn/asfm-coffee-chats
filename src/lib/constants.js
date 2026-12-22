export const SCHOOL_DOMAIN = 'asfm.edu.mx';

// 30-minute blocks, Monterrey time. Block i runs TIMES[i]–TIMES[i+1].
export const BLOCKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const TIMES = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00', '11:30', '12:00'];
export const blockTime = i => `${TIMES[i]}–${TIMES[i + 1]}`;
export const rangeLabel = (from, to) => `${TIMES[from]}–${TIMES[to]}`;

export const MIN_GRADE = 3.8;
export const MAX_ABSENCES = 2;

export const FIELDS = [
  'Engineering/Tech',
  'Healthcare',
  'Business/Finance',
  'Design/Arts',
  'Law',
  'Social Impact',
  'Entrepreneurship'
];

export const TOPICS = [
  'College applications & studying abroad',
  'Choosing a major',
  'Entry-level careers & internships',
  'Industry trends & skills',
  'Balancing passion projects and school',
  'Favorite part of my job'
];

// Counselor rubric. Each criterion is scored 0–3 by a person who has read the questions.
// Length is deliberately not a criterion: it was the easiest thing to game.
export const RUBRIC = [
  { key: 'specific', label: 'Specific to this alumnus', hint: 'Could only be asked of this person: their path, college, job.' },
  { key: 'research', label: 'Shows research', hint: 'Refers to something real about the alumnus or their field.' },
  { key: 'purpose', label: 'Clear purpose', hint: 'You can tell what the student wants to decide or learn.' }
];

export const meetsCriteria = r =>
  r != null && r.cl != null && r.rl != null && r.cl >= MIN_GRADE && r.rl >= MIN_GRADE && r.max_absences <= MAX_ABSENCES;
