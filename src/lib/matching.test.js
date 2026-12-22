import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMatching } from './matching.js';

const good = { cl: 3.9, rl: 3.9, max_absences: 0 };
const al = { id: 'a1', session_ids: ['s1'], block_from: 0, block_to: 1 };
const app = (id, extra = {}) => ({
  id, student_id: id, alumni_id: 'a1', session_id: 's1', window_from: 0, window_to: 8,
  consent_status: 'approved', record: good, rubric: { specific: 1, research: 1, purpose: 1 }, grade: 11, prior_chats: 0, ...extra
});

test('long, empty questions no longer win: rubric decides', () => {
  const { matches } = runMatching({
    sessionId: 's1', alumni: [al], seed: 'x',
    applications: [
      app('wordy', { questions: ['word '.repeat(200)], rubric: { specific: 0, research: 0, purpose: 1 } }),
      app('sharp', { questions: ['How did UT Austin co-ops help you land Google?'], rubric: { specific: 3, research: 3, purpose: 2 } })
    ]
  });
  assert.equal(matches[0].student_id, 'sharp');
  assert.equal(matches[0].backup_student_id, 'wordy');
});

test('first-timers get priority over repeat students with the same rubric', () => {
  const { matches } = runMatching({
    sessionId: 's1', alumni: [al], seed: 'x',
    applications: [app('repeat', { prior_chats: 1 }), app('first')]
  });
  assert.equal(matches[0].student_id, 'first');
});

test('no consent or unmet criteria without appeal: never matched', () => {
  const { matches } = runMatching({
    sessionId: 's1', alumni: [al], seed: 'x',
    applications: [
      app('noconsent', { consent_status: 'pending', rubric: { specific: 3, research: 3, purpose: 3 } }),
      app('lowgrades', { record: { cl: 3.5, rl: 3.9, max_absences: 0 } })
    ]
  });
  assert.equal(matches.length, 0);
});

test('approved appeal makes a student eligible', () => {
  const { matches } = runMatching({
    sessionId: 's1', alumni: [al], seed: 'x',
    applications: [app('appeal', { record: { cl: 3.5, rl: 3.9, max_absences: 3 }, appeal_status: 'approved' })]
  });
  assert.equal(matches.length, 1);
});

test('same seed, same result; locked blocks are kept', () => {
  const apps = [app('p'), app('q'), app('r')];
  const two = { ...al, block_to: 2 };
  const a = runMatching({ sessionId: 's1', alumni: [two], applications: apps, seed: 'k' });
  const b = runMatching({ sessionId: 's1', alumni: [two], applications: apps, seed: 'k' });
  assert.deepEqual(a.matches, b.matches);
  const locked = [{ alumni_id: 'a1', block: 0, student_id: 'q' }];
  const c = runMatching({ sessionId: 's1', alumni: [two], applications: apps, seed: 'k', locked });
  assert.equal(c.matches.length, 1);
  assert.equal(c.matches[0].block, 1);
  assert.notEqual(c.matches[0].student_id, 'q');
});

test('a backup is never a student who got a block of their own', () => {
  const two = { ...al, block_to: 2 };
  const { matches } = runMatching({ sessionId: 's1', alumni: [two], applications: [app('p'), app('q'), app('r')], seed: 'k' });
  assert.equal(matches.length, 2);
  const picked = new Set(matches.map(m => m.student_id));
  for (const m of matches) assert.ok(!picked.has(m.backup_student_id), `backup ${m.backup_student_id} also has a block`);
  assert.ok(matches.every(m => m.backup_student_id), 'the third student is the backup');
});
