// Demo backend: same interface as supabase.js, kept in localStorage, so the app can be previewed
// with no server. It enforces the same role rules in code, but it is NOT secure: never put real
// student data in demo mode.
import { MIN_GRADE } from '../constants.js';

export const mode = 'demo';
const KEY = 'asfm-coffee-v3';
const tick = () => new Promise(r => setTimeout(r, 120));
const rid = () => Math.random().toString(36).slice(2, 10);

export const PERSONAS = [
  { id: 'u-valeria', email: 'vmontes@asfm.edu.mx', full_name: 'Valeria Montes', role: 'student', grade: 11, blurb: 'Student, has not applied yet' },
  { id: 'u-andres', email: 'alozano@asfm.edu.mx', full_name: 'Andrés Lozano', role: 'student', grade: 12, blurb: 'Student with a pending request' },
  { id: 'u-mariana', email: 'mariana.trevino@gmail.com', full_name: 'Mariana Treviño', role: 'alumni', blurb: 'Approved alumna, Google' },
  { id: 'u-jorge', email: 'jorge.ibarra@gmail.com', full_name: 'Jorge Ibarra', role: 'alumni', blurb: 'Alumnus who has not registered yet' },
  { id: 'u-pcc', email: 'counselor@asfm.edu.mx', full_name: 'Ms. Salinas', role: 'pcc', blurb: 'PCC counselor' }
];

const COLOR = { 'Engineering/Tech': 'ocean', Healthcare: 'forest', 'Business/Finance': 'plum', 'Design/Arts': 'ember', Law: 'graphite', Entrepreneurship: 'gold' };
const A = (id, full_name, class_year, job_title, organization, major, college, college_country, field, topics, bio, session_ids, block_from, block_to) => ({
  id, full_name, class_year, job_title, organization, major, college, college_country, field, topics, bio,
  session_ids, block_from, block_to, photo_url: null, photo_y: 50, card_color: COLOR[field] ?? 'graphite', signature: full_name, status: 'approved'
});

function seed() {
  const profiles = [
    ...PERSONAS.map(({ blurb, ...p }) => p),
    { id: 'u-camila', email: 'creyes@asfm.edu.mx', full_name: 'Camila Reyes', role: 'student', grade: 11 },
    { id: 'u-diego', email: 'dsada@asfm.edu.mx', full_name: 'Diego Sada', role: 'student', grade: 10 },
    { id: 'u-daniel', email: 'dgarza@gmail.com', full_name: 'Daniel Garza', role: 'alumni' },
    { id: 'u-sofia', email: 'salanis@gmail.com', full_name: 'Sofía Alanís', role: 'alumni' },
    { id: 'u-luis', email: 'lcalderon@gmail.com', full_name: 'Luis Calderón', role: 'alumni' },
    { id: 'u-renata', email: 'rgonzalez@gmail.com', full_name: 'Renata González', role: 'alumni' },
    { id: 'u-pablo', email: 'pmartinez@gmail.com', full_name: 'Pablo Martínez', role: 'alumni' }
  ];
  const alumni = [
    A('u-mariana', 'Mariana Treviño', 2016, 'Software Engineer', 'Google', 'Computer Science', 'UT Austin', 'United States', 'Engineering/Tech', [0, 1, 3], 'Breaking into tech from Mexico, co-ops, and what a CS degree abroad really costs.', ['2027-01', '2027-02', '2027-04'], 0, 4),
    A('u-daniel', 'Daniel Garza', 2014, 'Resident Physician', 'Johns Hopkins Hospital', 'Biology', 'Johns Hopkins', 'United States', 'Healthcare', [0, 1, 4], 'Pre-med pressure, gap years and what med school is really like.', ['2027-01', '2027-03', '2027-05'], 2, 6),
    A('u-sofia', 'Sofía Alanís', 2018, 'Analyst', 'Deloitte', 'Economics', 'NYU', 'United States', 'Business/Finance', [0, 2, 5], 'Internships, recruiting and choosing between majors.', ['2027-02', '2027-04', '2027-05'], 4, 8),
    A('u-luis', 'Luis Calderón', 2012, 'Architect', 'Taller Calderón', 'Architecture', 'Tec de Monterrey', 'Mexico', 'Design/Arts', [1, 4, 5], 'Portfolios, studio life and keeping creative work alive.', ['2027-01', '2027-02', '2027-05'], 1, 5),
    A('u-renata', 'Renata González', 2017, 'Associate', 'Creel, García-Cuéllar', 'Law', 'IE University', 'Spain', 'Law', [0, 2, 3], 'Studying law in Europe and coming back to practice in Mexico.', ['2027-01', '2027-03'], 0, 3),
    A('u-pablo', 'Pablo Martínez', 2015, 'Founder', 'Hojas (agtech startup)', 'Mechanical Engineering', 'University of Toronto', 'Canada', 'Entrepreneurship', [2, 3, 4], 'Starting a company at 24, failing once, and what I would tell my 16-year-old self.', ['2027-01', '2027-02', '2027-04'], 3, 7)
  ];
  const app = (student_id, alumni_id, extra) => ({
    id: 'app-' + rid(), student_id, alumni_id, session_id: '2027-01', window_from: 0, window_to: 8,
    appeal: '', parent_email: '', letter_path: 'demo-letter', letter_name: 'signed-letter.pdf', signature: '',
    consent_status: 'pending', appeal_status: 'none', rubric: null, created_at: new Date().toISOString(), ...extra
  });
  const applications = [
    app('u-andres', 'u-mariana', {
      questions: ['Any tips?', 'What is it like to work at Google? I want to know everything about it because I really love technology and computers a lot.'],
      parent_email: 'lozano.family@example.com', signature: 'Andrés Lozano', consent_status: 'approved'
    }),
    app('u-camila', 'u-mariana', {
      questions: [
        'I have led our robotics team for two years. How did you show passion projects on your UT Austin application?',
        'You moved from CS to a Google role through co-ops. Would you pick co-ops over a summer internship again?'
      ],
      parent_email: 'reyes.family@example.com', signature: 'Camila Reyes', consent_status: 'approved',
      appeal: 'Captain of the robotics team; two regional awards.', appeal_status: 'pending', window_from: 1, window_to: 4
    }),
    app('u-diego', 'u-pablo', {
      questions: ['You failed your first startup. What was the first sign it was not working?', 'How did Toronto’s engineering program help when you started Hojas?'],
      parent_email: 'sada.family@example.com', signature: 'Diego Sada'
    })
  ];
  const student_records = [
    { student_id: 'u-andres', cl: 3.8, rl: 4.0, max_absences: 1 },
    { student_id: 'u-camila', cl: 3.7, rl: 3.9, max_absences: 2 }
  ];
  const sessions = [
    { id: '2027-01', label: 'Jan 29', starts_on: '2027-01-29', apply_open: true },
    { id: '2027-02', label: 'Feb 26', starts_on: '2027-02-26', apply_open: true },
    { id: '2027-03', label: 'Mar 9', starts_on: '2027-03-09', apply_open: true },
    { id: '2027-04', label: 'Apr 30', starts_on: '2027-04-30', apply_open: true },
    { id: '2027-05', label: 'May 28', starts_on: '2027-05-28', apply_open: true }
  ];
  return { me: null, profiles, alumni, applications, student_records, sessions, matches: [], email_queue: [] };
}

let S;
try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { S = null; }
S = S || seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const listeners = new Set();
const emit = () => listeners.forEach(f => f());

const me = () => S.profiles.find(p => p.id === S.me) ?? null;
const role = () => me()?.role;
const need = r => { if (role() !== r) throw new Error(`${r === 'pcc' ? 'PCC' : r} only`); };
const prof = id => S.profiles.find(p => p.id === id);

export async function getUser() { await tick(); return me(); }
export async function signInWithGoogle() { throw new Error('Google sign-in needs the real backend. Pick a demo person below.'); }
export async function signInAs(id) { S.me = id; save(); emit(); }
export async function signOut() { S.me = null; save(); emit(); }
export const onAuthChange = cb => { listeners.add(cb); return () => listeners.delete(cb); };
export function resetDemo() { const keep = S.me; S = seed(); S.me = keep; save(); emit(); }

export async function updateProfile(patch) { Object.assign(me(), { full_name: patch.full_name ?? me().full_name, grade: patch.grade ?? me().grade }); save(); }

export async function listSessions() { await tick(); return S.sessions; }

export async function listAlumni() {
  await tick();
  const visible = S.alumni.filter(a => a.status === 'approved' || a.id === S.me || role() === 'pcc');
  return visible.map(a => ({
    ...a,
    availability: Object.fromEntries(a.session_ids.map(s => [s, {
      taken: S.matches.filter(m => m.alumni_id === a.id && m.session_id === s && m.status === 'approved').length,
      requests: S.applications.filter(x => x.alumni_id === a.id && x.session_id === s).length
    }]))
  }));
}

export async function getMyAlumniProfile() { await tick(); return S.alumni.find(a => a.id === S.me) ?? null; }

export async function saveAlumniProfile(data, photo) {
  need('alumni');
  if (data.signature.trim().toLowerCase() !== data.full_name.trim().toLowerCase()) throw new Error('Signature must match full name');
  let photo_url = data.photo_url ?? null;
  if (photo) photo_url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(photo); });
  const prev = S.alumni.find(a => a.id === S.me);
  const { availability, ...row } = data;
  const next = { ...row, id: S.me, photo_url, status: prev?.status ?? 'pending' };
  S.alumni = prev ? S.alumni.map(a => (a.id === S.me ? next : a)) : [...S.alumni, next];
  save();
}

export async function myApplications() {
  await tick();
  return S.applications.filter(a => a.student_id === S.me).map(a => ({ ...a, alumni: S.alumni.find(x => x.id === a.alumni_id) }));
}

export async function submitApplication(app, letter) {
  need('student');
  if (S.applications.some(a => a.student_id === S.me && a.session_id === app.session_id)) throw new Error('You already have a request for this session.');
  if (app.signature.trim().toLowerCase() !== me().full_name.toLowerCase()) throw new Error('Signature must match your name');
  const letter_data = letter.size < 1_500_000
    ? await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(letter); })
    : null;
  const row = app;
  S.applications.push({
    ...row, id: 'app-' + rid(), student_id: S.me, letter_path: 'demo', letter_name: letter.name, letter_type: letter.type, letter_data,
    consent_status: 'pending', appeal_status: app.appeal?.trim() ? 'pending' : 'none', rubric: null, created_at: new Date().toISOString()
  });
  save();
}

export async function withdrawApplication(id) {
  const a = S.applications.find(x => x.id === id && x.student_id === S.me);
  if (!a) throw new Error('Not found');
  if (S.matches.some(m => m.application_id === id && m.status === 'approved')) throw new Error('Already confirmed. Contact PCC.');
  S.applications = S.applications.filter(x => x.id !== id);
  S.matches = S.matches.filter(m => m.application_id !== id);
  save();
}

export async function myChats() {
  await tick();
  return S.matches
    .filter(m => m.status === 'approved' && (m.student_id === S.me || m.alumni_id === S.me))
    .map(m => {
      const s = S.sessions.find(x => x.id === m.session_id);
      return {
        match_id: m.id, session_id: m.session_id, session_label: s.label, starts_on: s.starts_on, block: m.block, meet_link: m.meet_link,
        alumni_name: S.alumni.find(a => a.id === m.alumni_id).full_name, student_name: prof(m.student_id).full_name,
        questions: S.applications.find(a => a.id === m.application_id)?.questions ?? []
      };
    });
}

// ------------------------------------------------------------------ PCC
export async function listApplicationsFull() {
  need('pcc'); await tick();
  return S.applications.map(a => ({
    ...a,
    student: prof(a.student_id),
    grade: S.student_records.find(r => r.student_id === a.student_id)?.grade ?? prof(a.student_id)?.grade,
    alumni: S.alumni.find(x => x.id === a.alumni_id),
    record: S.student_records.find(r => r.student_id === a.student_id) ?? null,
    prior_chats: S.matches.filter(m => m.status === 'approved' && m.student_id === a.student_id && m.session_id !== a.session_id).length
  }));
}

export async function setRecord(student_id, rec) {
  need('pcc');
  S.student_records = [...S.student_records.filter(r => r.student_id !== student_id), { student_id, ...rec }];
  save();
}

export async function importRecords(rows) {
  need('pcc');
  let updated = 0;
  for (const r of rows) {
    const p = S.profiles.find(x => x.email === r.email.toLowerCase());
    if (!p) continue;
    await setRecord(p.id, { cl: r.cl, rl: r.rl, max_absences: r.abs, ...(r.grade ? { grade: r.grade } : {}) });
    updated++;
  }
  return { updated, unknown: rows.length - updated };
}

export async function updateApplication(id, patch) {
  need('pcc');
  Object.assign(S.applications.find(a => a.id === id), patch);
  save();
}

export async function letterUrl(path, app) {
  need('pcc');
  const a = app && S.applications.find(x => x.id === app.id);
  if (a?.letter_data) return a.letter_data;
  // Seeded applicants have no real file: show a placeholder letter.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100"><rect width="100%" height="100%" fill="#fffdf8"/><text x="70" y="120" font-family="Georgia" font-size="34">ASFM Liability Release Letter</text><text x="70" y="180" font-family="Georgia" font-size="20" fill="#555">Demo placeholder for ${a ? prof(a.student_id).full_name : 'student'}</text><line x1="70" y1="880" x2="380" y2="880" stroke="#222"/><line x1="460" y1="880" x2="780" y2="880" stroke="#222"/><line x1="70" y1="990" x2="380" y2="990" stroke="#222"/><text x="70" y="910" font-family="Georgia" font-size="16">Parent / guardian 1</text><text x="460" y="910" font-family="Georgia" font-size="16">Parent / guardian 2</text><text x="70" y="1020" font-family="Georgia" font-size="16">Witness</text><path d="M90 860 q40 -40 80 0 t80 -5 t70 0" stroke="#1d2b6f" stroke-width="2.5" fill="none"/><path d="M480 865 q30 -30 60 -4 t70 -6 t90 2" stroke="#1d2b6f" stroke-width="2.5" fill="none"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export async function setAlumniStatus(id, status) { need('pcc'); S.alumni.find(a => a.id === id).status = status; save(); }

export async function listMatches() {
  need('pcc'); await tick();
  return S.matches.map(m => ({
    ...m, student: prof(m.student_id), backup: m.backup_student_id ? prof(m.backup_student_id) : null,
    alumni: S.alumni.find(a => a.id === m.alumni_id)
  }));
}

export async function saveProposedMatches(sessionId, matches, seed) {
  need('pcc');
  S.matches = S.matches.filter(m => !(m.session_id === sessionId && m.status === 'proposed'));
  S.matches.push(...matches.map(m => ({ ...m, id: 'm-' + rid(), seed, status: 'proposed' })));
  save();
}

export async function approveMatch(id, link) {
  need('pcc');
  if (!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link)) throw new Error('Paste a Google Meet link like https://meet.google.com/abc-defg-hij');
  const m = S.matches.find(x => x.id === id);
  if (m.status === 'approved') throw new Error('Already approved');
  Object.assign(m, { status: 'approved', meet_link: link, approved_at: new Date().toISOString() });
  const s = S.sessions.find(x => x.id === m.session_id), a = S.alumni.find(x => x.id === m.alumni_id);
  const st = prof(m.student_id), al = prof(m.alumni_id), ap = S.applications.find(x => x.id === m.application_id);
  const times = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00', '11:30', '12:00'];
  const info = `${s.label}, ${times[m.block]}–${times[m.block + 1]} Monterrey time. Google Meet: ${link}`;
  const day = new Date(s.starts_on + 'T12:00:00'); day.setDate(day.getDate() - 1);
  const before = day.toISOString().slice(0, 10) + 'T08:00';
  const q = (to_email, subject, body, kind, send_at) => S.email_queue.push({ id: rid(), to_email, subject, body, kind, session_id: s.id, match_id: m.id, send_at, sent_at: null });
  const now = new Date().toISOString().slice(0, 16);
  q(st.email, `Your coffee chat with ${a.full_name}`, `You are confirmed: ${info}\n\nJoin with your ASFM Google account.`, 'confirm', now);
  q(ap.parent_email, `${st.full_name}’s coffee chat is confirmed`, `The PCC office approved ${st.full_name}’s chat with ASFM alumnus ${a.full_name}: ${info}\n\nA school moderator may join. Sessions are not recorded.`, 'confirm-parent', now);
  q(al.email, `Coffee chat confirmed with ${st.full_name}`, `${info}\n\nTheir questions:\n- ${ap.questions.join('\n- ')}`, 'confirm', now);
  q(st.email, `Reminder: coffee chat with ${a.full_name} tomorrow`, 'Tomorrow: ' + info, 'reminder', before);
  q(al.email, `Reminder: coffee chat with ${st.full_name} tomorrow`, 'Tomorrow: ' + info, 'reminder', before);
  const hm = mins => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  const start = 8 * 60 + 30 * m.block;
  q(st.email, `Starting in 20 minutes: your chat with ${a.full_name}`, 'In 20 minutes: ' + info, 'reminder-soon', `${s.starts_on}T${hm(start - 20)}`);
  q(al.email, `Starting in 20 minutes: your chat with ${st.full_name}`, 'In 20 minutes: ' + info, 'reminder-soon', `${s.starts_on}T${hm(start - 20)}`);
  q(st.email, `How did your chat with ${a.full_name} go?`, `Thanks for taking part in ASFM Coffee Chats. A short thank-you email to ${a.full_name} goes a long way.`, 'followup', `${s.starts_on}T${hm(start + 60)}`);
  if (!S.email_queue.some(e => e.kind === 'thanks' && e.to_email === al.email && e.session_id === s.id))
    q(al.email, 'Thank you from ASFM', 'Thank you for talking with ASFM students today. Your time shaped their next steps.', 'thanks', s.starts_on + 'T12:30');
  // In the real app the send-emails function does this every minute.
  S.email_queue.filter(e => !e.sent_at && e.send_at <= now).forEach(e => (e.sent_at = now));
  save();
}

export async function cancelMatch(id) {
  need('pcc');
  const m = S.matches.find(x => x.id === id); if (!m) throw new Error('No such match');
  const s = S.sessions.find(x => x.id === m.session_id), a = S.alumni.find(x => x.id === m.alumni_id);
  const st = prof(m.student_id), al = prof(m.alumni_id), ap = S.applications.find(x => x.id === m.application_id);
  S.email_queue = S.email_queue.filter(e => !(e.match_id === id && !e.sent_at));
  if (m.status === 'approved') {
    const now = new Date().toISOString().slice(0, 16);
    for (const [to, subj] of [[st.email, `Cancelled: coffee chat with ${a.full_name}`], [ap.parent_email, `Cancelled: ${st.full_name}’s coffee chat`], [al.email, `Cancelled: coffee chat with ${st.full_name}`]])
      S.email_queue.push({ id: rid(), to_email: to, subject: subj, body: `This chat is cancelled: ${s.label}. The PCC office will be in touch.`, kind: 'cancel', session_id: s.id, send_at: now, sent_at: now });
  }
  S.matches = S.matches.filter(x => x.id !== id);
  save();
}
export async function retryFailedEmails() { need('pcc'); return 0; }

export async function listEmails() { need('pcc'); await tick(); return [...S.email_queue].sort((a, b) => (a.send_at < b.send_at ? 1 : -1)); }

export { MIN_GRADE };

// ------------------------------------------------------------------ PCC settings
export async function listStaff() { need('pcc'); await tick(); return S.pcc_staff ?? (S.pcc_staff = ['counselor@asfm.edu.mx']); }
export async function addStaff(email) {
  need('pcc'); const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Enter a full email address.');
  const list = await listStaff(); if (list.includes(e)) throw new Error('Already on the list.');
  list.push(e); list.sort(); save();
}
export async function removeStaff(email) {
  need('pcc'); if (email === me().email) throw new Error('You can’t remove yourself.');
  S.pcc_staff = (await listStaff()).filter(x => x !== email); save();
}
export async function addSession(s) {
  need('pcc'); if (S.sessions.some(x => x.id === s.id)) throw new Error('There is already a session on that date.');
  S.sessions = [...S.sessions, s].sort((a, b) => a.starts_on.localeCompare(b.starts_on)); save();
}
export async function setSessionOpen(id, open) { need('pcc'); S.sessions.find(s => s.id === id).apply_open = open; save(); }

export async function sendEmailCode() { throw new Error('The demo has no sign-in.'); }
export async function verifyEmailCode() { throw new Error('The demo has no sign-in.'); }
export async function setMyName(name) { me().full_name = name.trim(); me().name_confirmed = true; save(); }
