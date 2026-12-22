// Matching for one session. Pure function: same inputs and seed give the same result,
// so any match a counselor publishes can be re-run and audited.
//
// Ranking, highest first:
//   1. Counselor rubric total (0–9): specificity, research, purpose. Read by a person, not counted.
//   2. +2 if the student has never had a coffee chat (spreads chats across more students).
//   3. +1 if the student is in grade 12 (last chance before graduating).
//   4. Ties broken by a seeded lottery, never by who applied first or who wrote more.

import { meetsCriteria } from './constants.js';

export const FIRST_CHAT_BONUS = 2;
export const SENIOR_BONUS = 1;

// Small deterministic hash (FNV-1a) → [0, 1).
export function lottery(seed, id) {
  let h = 0x811c9dc5;
  const s = `${seed}:${id}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 2 ** 32;
}

export function rubricTotal(app) {
  const r = app.rubric;
  if (!r) return null;
  return (r.specific ?? 0) + (r.research ?? 0) + (r.purpose ?? 0);
}

export function isEligible(app) {
  if (app.consent_status !== 'approved') return { ok: false, why: 'Parent letter not approved' };
  if (meetsCriteria(app.record)) return { ok: true };
  if (!app.record) return { ok: false, why: 'Grades not entered' };
  if (app.appeal_status === 'approved') return { ok: true, viaAppeal: true };
  return { ok: false, why: 'Below criteria, appeal not approved' };
}

export function priority(app, seed) {
  const rubric = rubricTotal(app) ?? 0;
  const first = app.prior_chats ? 0 : FIRST_CHAT_BONUS;
  const senior = app.grade === 12 ? SENIOR_BONUS : 0;
  return { points: rubric + first + senior, rubric, first, senior, tie: lottery(seed, app.student_id) };
}

const byPriority = (a, b) => b.p.points - a.p.points || b.p.tie - a.p.tie;

/**
 * @param {object} input
 * @param {string} input.sessionId
 * @param {Array} input.alumni        [{id, session_ids, block_from, block_to}]
 * @param {Array} input.applications  [{id, student_id, alumni_id, session_id, window_from, window_to,
 *                                      consent_status, appeal_status, record, rubric, prior_chats, grade}]
 * @param {Array} input.locked        approved matches already in this session [{alumni_id, block, student_id}]
 * @param {string} input.seed
 * @returns {{matches: Array, ranking: Array, unscored: Array}}
 */
export function runMatching({ sessionId, alumni, applications, locked = [], seed }) {
  const apps = applications.filter(a => a.session_id === sessionId);
  const ranked = apps
    .map(a => ({ a, e: isEligible(a), p: priority(a, seed) }))
    .filter(x => x.e.ok);
  const unscored = ranked.filter(x => rubricTotal(x.a) == null).map(x => x.a);
  ranked.sort(byPriority);

  const used = new Set(locked.map(m => m.student_id));
  const matches = [];

  for (const al of alumni.filter(a => a.session_ids.includes(sessionId))) {
    for (let b = al.block_from; b < al.block_to; b++) {
      if (locked.some(m => m.alumni_id === al.id && m.block === b)) continue;
      const pool = ranked.filter(
        x => x.a.alumni_id === al.id && !used.has(x.a.student_id) && b >= x.a.window_from && b < x.a.window_to
      );
      if (!pool.length) continue;
      const [pick] = pool;
      used.add(pick.a.student_id);
      matches.push({
        session_id: sessionId,
        alumni_id: al.id,
        student_id: pick.a.student_id,
        application_id: pick.a.id,
        backup_student_id: null,
        _pool: pool,
        block: b,
        points: pick.p.points,
        breakdown: pick.p
      });
    }
  }

  // Backups last, so a backup is never someone who got a block of their own.
  for (const m of matches) {
    m.backup_student_id = m._pool.find(x => !used.has(x.a.student_id))?.a.student_id ?? null;
    delete m._pool;
  }

  return {
    matches,
    ranking: ranked.map(x => ({ application_id: x.a.id, student_id: x.a.student_id, ...x.p })),
    unscored
  };
}
