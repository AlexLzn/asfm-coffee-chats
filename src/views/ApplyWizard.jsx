import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileUp } from 'lucide-react';
import { api } from '../lib/api/index.js';
import { TIMES, MIN_GRADE, MAX_ABSENCES, rangeLabel } from '../lib/constants.js';
import { CodeOfConduct, LiabilityLetter, avatarFor, useToast } from '../lib/ui.jsx';
import { slotsLeft } from './Browse.jsx';
import { Check as Tick, Select, Shine, Status } from '../components/kit.jsx';

const STEPS = ['When', 'Your questions', 'Code of conduct', 'Parent consent', 'Review'];
const QMIN = 10, QMAX = 400, MAX_FILE = 5 * 1024 * 1024;

export default function ApplyWizard({ user, alumnus: a, onDone, onCancel }) {
  const toast = useToast();
  const first = a.full_name.split(' ')[0];
  const [step, setStep] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [taken, setTaken] = useState([]);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState({
    session_id: '', window_from: a.block_from, window_to: a.block_to,
    q: ['', '', ''], appealOn: false, appeal: '', signature: '', parent_email: '', letter: null
  });
  const set = (k, v) => setD(s => ({ ...s, [k]: v }));

  useEffect(() => {
    Promise.all([api.listSessions(), api.myApplications()]).then(([s, mine]) => {
      setSessions(s);
      const used = mine.map(m => m.session_id);
      setTaken(used);
      const firstOpen = a.session_ids.find(id => s.find(x => x.id === id)?.apply_open && slotsLeft(a, id) > 0 && !used.includes(id));
      setD(x => ({ ...x, session_id: firstOpen ?? '' }));
    });
  }, [a]);

  const choices = a.session_ids.map(id => sessions.find(s => s.id === id)).filter(Boolean);
  const overlap = Math.min(d.window_to, a.block_to) - Math.max(d.window_from, a.block_from);
  const qs = d.q.map(x => x.trim()).filter(Boolean);

  const problems = [
    [
      !d.session_id && 'Pick a session.',
      d.window_to <= d.window_from && 'Your end time must be after your start time.',
      overlap <= 0 && `Your times don’t overlap with ${first}’s (${rangeLabel(a.block_from, a.block_to)}).`
    ],
    [
      qs.length < 2 && 'Write at least 2 questions.',
      d.q.some(x => x.trim() && x.trim().length < QMIN) && `Each question needs at least ${QMIN} characters.`,
      d.q.some(x => x.length > QMAX) && `Keep each question under ${QMAX} characters.`,
      d.appealOn && !d.appeal.trim() && 'Tell us why you’re a great fit, or turn the appeal off.'
    ],
    [d.signature.trim().toLowerCase() !== user.full_name.toLowerCase() && `Type your name exactly as “${user.full_name}”.`],
    [
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.parent_email) && 'Enter a parent or guardian email.',
      d.parent_email.trim().toLowerCase() === user.email && 'Use your parent’s email, not yours.',
      !d.letter && 'Upload the signed letter.'
    ],
    []
  ].map(list => list.filter(Boolean));

  const next = () => {
    if (problems[step].length) return toast(problems[step][0], true);
    setStep(s => s + 1);
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    setBusy(true);
    try {
      await api.submitApplication(
        {
          alumni_id: a.id, session_id: d.session_id, window_from: +d.window_from, window_to: +d.window_to,
          questions: qs, appeal: d.appealOn ? d.appeal.trim() : '', signature: d.signature.trim(),
          parent_email: d.parent_email.trim().toLowerCase()
        },
        d.letter
      );
      toast('Request sent. You’ll get an email if you’re matched.');
      onDone();
    } catch (e) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = f => {
    if (!f) return;
    if (f.size > MAX_FILE) return toast('That file is over 5 MB. Try a smaller scan or a photo.', true);
    if (!/^(application\/pdf|image\/)/.test(f.type)) return toast('Upload a PDF or a photo.', true);
    set('letter', f);
  };

  const sessLabel = id => sessions.find(s => s.id === id)?.label;

  return (
    <div className="wizard">
      <button className="btn ghost" onClick={onCancel} style={{ paddingLeft: 0 }}><ArrowLeft size={16} /> Back to alumni</button>
      <div className="mini-alum" style={{ marginTop: 10 }}>
        <img src={avatarFor(a, a.field)} alt="" />
        <div>
          <div className="eyebrow" style={{ margin: 0 }}>Request a chat</div>
          <h2>{a.full_name}</h2>
          <div className="small mute">{a.job_title}, {a.organization} · {a.college}</div>
        </div>
      </div>

      <div className="steps" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <div key={s} className={`step${i < step ? ' done' : ''}${i === step ? ' on' : ''}`}>
            <Status status={i < step ? 'done' : i === step ? 'running' : 'pending'} label={s} size={16} fontSize={12.5} />
          </div>
        ))}
      </div>

      <div className="card">
        {step === 0 && (
          <>
            <h3>When can you meet?</h3>
            <p className="mute small" style={{ margin: '4px 0 18px' }}>Each chat is a 30-minute block, Monterrey time. We pick the exact block for you.</p>
            <div className="field">
              <label className="f">Session</label>
              <div className="session-pick">
                {choices.map(s => {
                  const left = slotsLeft(a, s.id), mine = taken.includes(s.id), ok = s.apply_open && left > 0 && !mine;
                  return (
                    <button
                      key={s.id} type="button" disabled={!ok} aria-pressed={d.session_id === s.id}
                      onClick={() => set('session_id', s.id)}
                    >
                      <b>{s.label}</b>
                      <span>{mine ? 'You applied' : left > 0 ? `${left} slot${left > 1 ? 's' : ''} left` : 'Full'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="hint">One request per session. To meet someone else in the same session, withdraw this one first.</div>
            </div>
            <div className="grid2">
              <div className="field">
                <label className="f">Free from</label>
                <Select ariaLabel="Free from" value={d.window_from} onChange={v => set('window_from', v)}
                  options={TIMES.slice(0, -1).map((t, i) => ({ value: i, label: t }))} />
              </div>
              <div className="field">
                <label className="f">Free until</label>
                <Select ariaLabel="Free until" value={d.window_to} onChange={v => set('window_to', v)}
                  options={TIMES.map((t, i) => ({ value: i, label: t })).slice(1)} />
              </div>
            </div>
            <div className="note small">{first} is free {rangeLabel(a.block_from, a.block_to)}. {overlap > 0 ? `You overlap for ${overlap * 30} minutes.` : 'Your times don’t overlap yet.'}</div>
          </>
        )}

        {step === 1 && (
          <>
            <h3>What do you want to ask {first}?</h3>
            <p className="mute small" style={{ margin: '4px 0 14px' }}>
              A counselor reads these and scores them on three things: is it specific to {first}, does it show you researched them, and is it clear what you want to learn. Length doesn’t earn points.
            </p>
            <div className="note small" style={{ marginBottom: 16 }}>
              <b>Weak:</b> “What is it like to work at {a.organization}?” &nbsp; <b>Strong:</b> “You studied {a.major} at {a.college}. What would you do differently if you were choosing again?”
            </div>
            {d.q.map((v, i) => (
              <div className="field" key={i}>
                <label className="f" htmlFor={`q${i}`}>Question {i + 1}{i === 2 ? ' (optional)' : ''}</label>
                <textarea id={`q${i}`} rows={2} value={v} maxLength={QMAX + 50}
                  onChange={e => set('q', d.q.map((x, j) => (j === i ? e.target.value : x)))} />
                <div className={`counter${v.length > QMAX ? ' bad' : ''}`}>{v.length}/{QMAX}</div>
              </div>
            ))}
            <hr className="divider" />
            <Tick label="I might not meet the criteria" checked={d.appealOn} onChange={v => set('appealOn', v)} />
            <p className="small mute" style={{ margin: '6px 0 12px 30px' }}>
                  You need {MIN_GRADE}+ in Committed and Respectful Learner and {MAX_ABSENCES} or fewer unexcused absences per class. Counselors check this. If you might fall short, tell them why you’d still be a great fit.
            </p>
            {d.appealOn && (
              <textarea rows={3} value={d.appeal} maxLength={800} onChange={e => set('appeal', e.target.value)}
                placeholder="Extracurricular achievements, demonstrated passion…" />
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h3>Code of Ethics &amp; Standards of Conduct</h3>
            <p className="mute small" style={{ margin: '4px 0 14px' }}>Read it, then sign by typing your full name.</p>
            <CodeOfConduct who="student" />
            <div className="field" style={{ marginTop: 16 }}>
              <label className="f" htmlFor="sg">Signature</label>
              <input id="sg" value={d.signature} onChange={e => set('signature', e.target.value)} placeholder={user.full_name} autoComplete="off" />
              <div className="hint">Type “{user.full_name}”. This counts as your signature.</div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h3>Parental liability release</h3>
            <p className="mute small" style={{ margin: '4px 0 14px' }}>Your parents sign on paper, you upload it here. Only the PCC office can open it.</p>
            <LiabilityLetter />
            <div className="field" style={{ marginTop: 16 }}>
              <label className="f" htmlFor="pe">Parent or guardian email</label>
              <input id="pe" type="email" value={d.parent_email} onChange={e => set('parent_email', e.target.value)} placeholder="parent@example.com" />
              <div className="hint">They get the confirmation when you’re matched.</div>
            </div>
            <label className={`drop${d.letter ? ' has' : ''}`}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}>
              <input type="file" accept=".pdf,image/*" onChange={e => pickFile(e.target.files[0])} />
              {d.letter ? <Check size={22} /> : <FileUp size={22} />}
              <b>{d.letter ? d.letter.name : 'Upload the signed letter'}</b>
              <span className="small">{d.letter ? `${Math.round(d.letter.size / 1024)} KB · click to replace` : 'PDF or photo, up to 5 MB. Drag it here or click.'}</span>
            </label>
          </>
        )}

        {step === 4 && (
          <>
            <h3>Check and send</h3>
            <dl className="review">
              <dt>Alumnus</dt><dd>{a.full_name}, {a.job_title} at {a.organization}</dd>
              <dt>Session</dt><dd>{sessLabel(d.session_id)}, free {rangeLabel(d.window_from, d.window_to)} Monterrey time</dd>
              <dt>Questions</dt><dd><ol className="questions">{qs.map((q, i) => <li key={i}>{q}</li>)}</ol></dd>
              {d.appealOn && <><dt>Appeal</dt><dd>{d.appeal}</dd></>}
              <dt>Signed</dt><dd>{d.signature}</dd>
              <dt>Parent consent</dt><dd>{d.letter?.name} · confirmation to {d.parent_email}</dd>
            </dl>
            <div className="note small" style={{ marginTop: 18 }}>
              Next: a counselor checks your grades and your parents’ letter, then matches students for each block. If you’re picked you’ll get an email with the Google Meet link, and a reminder the day before.
            </div>
          </>
        )}

        <div className="wiz-foot">
          {step > 0 ? <button className="btn sec" onClick={() => setStep(s => s - 1)}><ArrowLeft size={16} /> Back</button> : <span />}
          <span className="small mute">Step {step + 1} of {STEPS.length}</span>
          {step < STEPS.length - 1
            ? <button className="btn pri" onClick={next}>Continue <ArrowRight size={16} /></button>
            : <Shine size="md" onClick={submit} disabled={busy}>{busy ? 'Sending…' : 'Send request'} <ArrowRight size={16} /></Shine>}
        </div>
      </div>
    </div>
  );
}
