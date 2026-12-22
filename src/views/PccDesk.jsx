import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Shuffle, Upload, X } from 'lucide-react';
import { api } from '../lib/api/index.js';
import { BLOCKS, RUBRIC, blockTime, meetsCriteria, rangeLabel } from '../lib/constants.js';
import { isEligible, priority, rubricTotal, runMatching } from '../lib/matching.js';
import { Modal, useToast } from '../lib/ui.jsx';
import { Segment, Select, Status } from '../components/kit.jsx';
import CountUp from '../components/reactbits/CountUp.jsx';

const Num = ({ n }) => <CountUp to={n} duration={1.1} trigger="load" />;

const MEET = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

function Grades({ app, onSave }) {
  const r = app.record ?? {};
  const [v, setV] = useState({ grade: r.grade ?? '', cl: r.cl ?? '', rl: r.rl ?? '', max_absences: r.max_absences ?? '' });
  const dirty = ['grade', 'cl', 'rl', 'max_absences'].some(k => String(v[k]) !== String(r[k] ?? ''));
  const ok = v.cl !== '' && v.rl !== '' && v.max_absences !== '' && (v.grade === '' || [9, 10, 11, 12].includes(+v.grade));
  return (
    <div className="panel">
      <h4>Grades (PCC only)</h4>
      <div className="trio quad">
        <label>Grade<input type="number" min="9" max="12" value={v.grade} onChange={e => setV({ ...v, grade: e.target.value })} /></label>
        <label>CL<input type="number" step="0.1" min="0" max="4" value={v.cl} onChange={e => setV({ ...v, cl: e.target.value })} /></label>
        <label>RL<input type="number" step="0.1" min="0" max="4" value={v.rl} onChange={e => setV({ ...v, rl: e.target.value })} /></label>
        <label>Abs.<input type="number" min="0" value={v.max_absences} onChange={e => setV({ ...v, max_absences: e.target.value })} /></label>
      </div>
      {dirty
        ? <button className="btn pri sm" disabled={!ok} onClick={() => onSave({ cl: +v.cl, rl: +v.rl, max_absences: +v.max_absences, grade: v.grade === '' ? null : +v.grade })}>Save grades</button>
        : !app.record ? <Status status="pending" label="Not entered" fontSize={13} />
        : meetsCriteria(app.record) ? <Status status="done" label="Meets criteria" fontSize={13} />
        : <Status status="failed" label="Below criteria" fontSize={13} />}
    </div>
  );
}

function Applicant({ app, onPatch, onGrades, onView }) {
  // Scores live locally first, so quick picks merge instead of overwriting each other
  // while the previous save is still on its way.
  const [rubric, setLocalRubric] = useState(app.rubric);
  const latest = useRef(app.rubric);
  const editedAt = useRef(0);
  useEffect(() => {
    if (Date.now() - editedAt.current < 5000) return; // a reload from before our last pick
    latest.current = app.rubric; setLocalRubric(app.rubric);
  }, [app.rubric]);
  const view = { ...app, rubric };
  const e = isEligible(view);
  const total = rubricTotal(view);
  const p = priority(view, 'preview');
  const setRubric = (k, val) => {
    const next = { ...(latest.current ?? { specific: 0, research: 0, purpose: 0 }), [k]: +val };
    latest.current = next; editedAt.current = Date.now(); setLocalRubric(next);
    onPatch({ rubric: next });
  };
  const needsAppeal = app.record && !meetsCriteria(app.record);
  return (
    <div className="card applicant">
      <div className="applicant-head">
        <div>
          <h3>{app.student?.full_name}</h3>
          <div className="small mute">
            Grade {app.grade ?? '?'} · {app.student?.email} · wants <b>{app.alumni?.full_name}</b> · free {rangeLabel(app.window_from, app.window_to)}
          </div>
        </div>
        <div className="row">
          {app.prior_chats > 0 && <span className="badge mute">Had {app.prior_chats} chat{app.prior_chats > 1 ? 's' : ''}</span>}
          {e.ok
            ? <Status status="done" label={`Ready to match${e.viaAppeal ? ' (appeal)' : ''}`} />
            : <Status status="running" label={e.why} />}
        </div>
      </div>

      <div className="panels">
        <Grades app={app} onSave={onGrades} />

        <div className="panel">
          <h4>Parent letter</h4>
          <button className="btn sec sm" onClick={onView}><Eye size={14} /> View signed letter</button>
          <div className="small mute">Confirmation goes to {app.parent_email}</div>
          {app.consent_status === 'pending' ? (
            <div className="row">
              <button className="btn ok sm" onClick={() => onPatch({ consent_status: 'approved' })}>Approve</button>
              <button className="btn danger sm" onClick={() => onPatch({ consent_status: 'rejected' })}>Reject</button>
            </div>
          ) : (
            <div className="row">
              <Status status={app.consent_status === 'approved' ? 'done' : 'failed'} label={app.consent_status === 'approved' ? 'Approved' : 'Rejected'} fontSize={13} />
              <button className="btn ghost sm" onClick={() => onPatch({ consent_status: 'pending' })}>Undo</button>
            </div>
          )}
        </div>

        <div className="panel">
          <h4>Appeal</h4>
          {app.appeal ? <div className="small">“{app.appeal}”</div> : <div className="small mute">No appeal given.</div>}
          {app.appeal && (needsAppeal || app.appeal_status !== 'pending') && (
            app.appeal_status === 'pending' ? (
              <div className="row">
                <button className="btn ok sm" onClick={() => onPatch({ appeal_status: 'approved' })}>Approve</button>
                <button className="btn danger sm" onClick={() => onPatch({ appeal_status: 'rejected' })}>Reject</button>
              </div>
            ) : (
              <div className="row">
                <Status status={app.appeal_status === 'approved' ? 'done' : 'failed'} label={app.appeal_status === 'approved' ? 'Approved' : 'Rejected'} fontSize={13} />
                <button className="btn ghost sm" onClick={() => onPatch({ appeal_status: 'pending' })}>Undo</button>
              </div>
            )
          )}
          {app.appeal && !needsAppeal && app.appeal_status === 'pending' && <div className="small mute">Only needed if grades fall short.</div>}
        </div>

        <div className="panel">
          <h4>Question score</h4>
          {RUBRIC.map(r => (
            <div className="rubric-row" key={r.key} title={r.hint}>
              <span>{r.label}</span>
              <Select size="sm" menuWidth={90} align="right" ariaLabel={r.label} placeholder="–" value={rubric?.[r.key] ?? ''}
                onChange={v => setRubric(r.key, v)} options={[0, 1, 2, 3].map(n => ({ value: n, label: String(n) }))} />
            </div>
          ))}
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="score">{total ?? '–'}<span className="small mute">/9</span></span>
            <span className="small mute" title="Rubric + first chat bonus + grade 12 bonus">Priority {total == null ? '–' : p.points}</span>
          </div>
        </div>
      </div>

      <div>
        <div className="small mute" style={{ marginBottom: 4 }}>Questions</div>
        <ol className="questions">{app.questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
      </div>
    </div>
  );
}

function ImportGrades({ onDone }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const run = async () => {
    const rows = text.split('\n').map(l => l.split(/[,\t;]/).map(x => x.trim())).filter(r => r[0]?.includes('@'))
      .map(([email, cl, rl, abs, grade]) => ({ email, cl: +cl, rl: +rl, abs: +abs, grade: [9, 10, 11, 12].includes(+grade) ? +grade : null }))
      .filter(r => [r.cl, r.rl, r.abs].every(Number.isFinite));
    if (!rows.length) return toast('No rows found. Use: email, CL, RL, absences', true);
    try {
      const r = await api.importRecords(rows);
      toast(`Updated ${r.updated} students${r.unknown ? `, ${r.unknown} emails not found` : ''}`);
      setText(''); onDone();
    } catch (e) { toast(e.message, true); }
  };
  return (
    <details className="card flat tight">
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}><Upload size={14} style={{ verticalAlign: -2 }} /> Import grades from a spreadsheet</summary>
      <p className="small mute" style={{ margin: '10px 0' }}>Paste rows from the SIS export: <code>email, CL, RL, max absences, grade level</code> (grade level is optional; it decides the grade 12 bonus). One student per line. Faster than typing them one by one.</p>
      <textarea rows={4} value={text} onChange={e => setText(e.target.value)} placeholder={'creyes@asfm.edu.mx, 3.7, 3.9, 2, 11\nvmontes@asfm.edu.mx, 3.9, 3.9, 0, 12'} />
      <button className="btn pri sm" style={{ marginTop: 8 }} onClick={run}>Import</button>
    </details>
  );
}

function MatchRow({ m, onApprove, onCancel, defaultLink }) {
  const [link, setLink] = useState(m.meet_link || defaultLink || '');
  const [arming, setArming] = useState(false);
  const cancel = () => {
    if (!arming) { setArming(true); setTimeout(() => setArming(false), 4000); return; }
    setArming(false); onCancel(m);
  };
  const ok = MEET.test(link.trim());
  return (
    <div className="card match">
      <div className="blk"><b>{BLOCKS[m.block]}</b><span>{blockTime(m.block)}</span></div>
      <div>
        <h3>{m.student?.full_name} <span className="mute" style={{ fontWeight: 400 }}>with</span> {m.alumni?.full_name}</h3>
        <div className="small mute">
          Backup: {m.backup?.full_name ?? 'none'}
          {m.breakdown && ` · priority ${m.breakdown.points} (rubric ${m.breakdown.rubric} + first chat ${m.breakdown.first} + senior ${m.breakdown.senior})`}
        </div>
        {m.status === 'proposed' && (
          <div className="row" style={{ marginTop: 10 }}>
            <input style={{ maxWidth: 340 }} placeholder="https://meet.google.com/abc-defg-hij" value={link} onChange={e => setLink(e.target.value)} aria-label="Google Meet link" />
            <span className="small mute">From the school’s Google Calendar event for this alumnus.</span>
          </div>
        )}
        {m.status === 'approved' && <a className="small" href={m.meet_link} target="_blank" rel="noopener noreferrer">{m.meet_link}</a>}
      </div>
      {m.status === 'approved'
        ? <div className="stack" style={{ gap: 8, justifyItems: 'end' }}>
            <Status status="done" label="Approved · emails queued" />
            <button className="btn danger sm" onClick={cancel}>{arming ? 'Click again: email everyone it’s cancelled' : 'Cancel chat'}</button>
          </div>
        : <button className="btn pri" disabled={!ok} onClick={() => onApprove(m, link.trim())}>Approve &amp; email</button>}
    </div>
  );
}

export default function PccDesk() {
  const toast = useToast();
  const [sessions, setSessions] = useState([]);
  const [sid, setSid] = useState(null);
  const [apps, setApps] = useState([]);
  const [alumni, setAlumni] = useState([]);
  const [matches, setMatches] = useState([]);
  const [letter, setLetter] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      const [s, a, al, m] = await Promise.all([api.listSessions(), api.listApplicationsFull(), api.listAlumni(), api.listMatches()]);
      setSessions(s); setApps(a); setAlumni(al.filter(x => x.status === 'approved')); setMatches(m);
      setSid(cur => cur ?? s[0]?.id);
    } catch (e) { toast(e.message, true); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const inSess = useMemo(() => apps.filter(a => a.session_id === sid), [apps, sid]);
  const mInSess = matches.filter(m => m.session_id === sid);
  const eligible = inSess.filter(a => isEligible(a).ok);
  const unscored = eligible.filter(a => rubricTotal(a) == null);
  const shown = inSess.filter(a =>
    filter === 'all' ? true :
    filter === 'todo' ? !isEligible(a).ok || rubricTotal(a) == null :
    isEligible(a).ok);

  const patch = async (id, p) => { try { await api.updateApplication(id, p); load(); } catch (e) { toast(e.message, true); } };
  const grades = async (studentId, r) => { try { await api.setRecord(studentId, r); toast('Grades saved'); load(); } catch (e) { toast(e.message, true); } };
  const view = async a => { try { setLetter({ a, url: await api.letterUrl(a.letter_path, a) }); } catch (e) { toast(e.message, true); } };

  const match = async () => {
    const seed = `${sid}-${Date.now().toString(36)}`;
    const locked = mInSess.filter(m => m.status === 'approved');
    const res = runMatching({ sessionId: sid, alumni, applications: apps, locked, seed });
    try {
      await api.saveProposedMatches(sid, res.matches, seed);
      toast(res.matches.length ? `${res.matches.length} match${res.matches.length > 1 ? 'es' : ''} proposed` : 'No one ready to match yet');
      load();
    } catch (e) { toast(e.message, true); }
  };

  const cancelChat = async m => {
    try { await api.cancelMatch(m.id); toast(m.status === 'approved' ? 'Cancelled. Student, parent and alumnus are emailed.' : 'Removed'); load(); }
    catch (e) { toast(e.message, true); }
  };

  const approve = async (m, link) => {
    try { await api.approveMatch(m.id, link); toast('Approved. Confirmations sent, reminders scheduled.'); load(); } catch (e) { toast(e.message, true); }
  };

  const s = sessions.find(x => x.id === sid);
  const reminder = s && new Date(new Date(s.starts_on + 'T12:00:00').getTime() - 14 * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const linkFor = m => mInSess.find(x => x.alumni_id === m.alumni_id && x.meet_link)?.meet_link;

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div>
        <span className="eyebrow">PCC only</span>
        <h1>PCC desk</h1>
      </div>
      {sid && (
        <div className="seg-wrap">
          <Segment size="md" value={sid} onChange={setSid}
            items={sessions.map(x => ({ value: x.id, label: `${x.label} · ${apps.filter(a => a.session_id === x.id).length}` }))} />
        </div>
      )}

      <div className="stats">
        <div className="stat"><div className="n"><Num n={inSess.length} /></div><div className="l">Applicants</div></div>
        <div className="stat"><div className="n"><Num n={inSess.filter(a => a.consent_status === 'approved').length} /></div><div className="l">Letters approved</div></div>
        <div className="stat"><div className="n"><Num n={eligible.length} /></div><div className="l">Ready to match</div></div>
        <div className="stat"><div className="n"><Num n={mInSess.filter(m => m.status === 'approved').length} /><span className="dim">/{mInSess.length}</span></div><div className="l">Matches approved</div></div>
      </div>
      {reminder && <div className="note">Update Committed and Respectful Learner grades by <b>{reminder}</b>. PCC staff get an email reminder that morning.</div>}

      <ImportGrades onDone={load} />

      <section className="stack">
        <div className="section-head">
          <h2>Applicants</h2>
          <Segment value={filter} onChange={setFilter}
            items={[{ value: 'all', label: 'All' }, { value: 'todo', label: 'Needs action' }, { value: 'ready', label: 'Ready' }]} />
        </div>
        {shown.map(a => (
          <Applicant key={a.id} app={a} onPatch={p => patch(a.id, p)} onGrades={r => grades(a.student_id, r)} onView={() => view(a)} />
        ))}
        {!shown.length && <div className="card empty">Nothing here.</div>}
      </section>

      <section className="stack">
        <div className="section-head">
          <div>
            <h2>Matches</h2>
            <p className="small mute" style={{ marginTop: 4, maxWidth: '70ch' }}>
              Ranked by your question score, then +2 for students who’ve never had a chat and +1 for seniors. Ties go to a recorded lottery, never to who wrote more or applied first. Approved matches are kept when you re-run.
            </p>
          </div>
          <button className="btn pri" onClick={match} disabled={unscored.length > 0 || !eligible.length}><Shuffle size={16} /> Match students</button>
        </div>
        {unscored.length > 0 && <div className="note">Score the questions for <b>{unscored.map(a => a.student?.full_name).join(', ')}</b> before matching.</div>}
        {mInSess.map(m => <MatchRow key={m.id + m.status + (linkFor(m) ?? '')} m={m} onApprove={approve} onCancel={cancelChat} defaultLink={linkFor(m)} />)}
        {!mInSess.length && <div className="card empty">No matches yet for this session.</div>}
        {mInSess[0]?.seed && <div className="small mute">Lottery seed for this run: <code>{mInSess.find(m => m.status === 'proposed')?.seed ?? mInSess[0].seed}</code> (re-running with it gives the same result).</div>}
      </section>

      {letter && (
        <Modal title={`${letter.a.student?.full_name}: signed liability letter`} onClose={() => setLetter(null)}>
          <div className="modal-body">
            {/pdf/.test(letter.a.letter_type ?? letter.a.letter_path) || letter.url.startsWith('data:application/pdf')
              ? <iframe title="Signed letter" src={letter.url} />
              : <img alt="Signed letter" src={letter.url} />}
          </div>
          <div className="modal-head" style={{ borderTop: '1px solid var(--line)', borderBottom: 0 }}>
            <span className="small mute">Check both parent signatures and the witness line. Links expire after 2 minutes.</span>
            <div className="row">
              <button className="btn danger sm" onClick={() => { patch(letter.a.id, { consent_status: 'rejected' }); setLetter(null); }}><X size={14} /> Reject</button>
              <button className="btn ok sm" onClick={() => { patch(letter.a.id, { consent_status: 'approved' }); setLetter(null); }}><Check size={14} /> Approve</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
