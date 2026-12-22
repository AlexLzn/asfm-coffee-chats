import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api } from '../lib/api/index.js';
import { FIELDS, TOPICS, TIMES } from '../lib/constants.js';
import { CodeOfConduct, avatarFor, useToast } from '../lib/ui.jsx';
import AlumCard, { CARD_COLORS } from '../components/AlumCard.jsx';
import { ChatCard } from './MyRequests.jsx';
import { Check, Select, Status } from '../components/kit.jsx';

// Shrink a photo in the browser before upload: max 900px on the long side, JPEG. Keeps uploads small
// and strips camera metadata (location etc.), since we redraw the pixels.
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const r = new FileReader();
    r.onload = () => { img.src = r.result; };
    r.onerror = reject;
    img.onerror = () => reject(new Error('That image could not be read. Try a JPG or PNG.'));
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/jpeg', 0.85);
      c.toBlob(b => resolve({ blob: new File([b], 'photo.jpg', { type: 'image/jpeg' }), dataUrl }), 'image/jpeg', 0.85);
    };
    r.readAsDataURL(file);
  });
}

const STATUS = {
  pending: ['warn', 'Waiting for PCC approval. Students can’t see you yet.'],
  approved: ['ok', 'Live. Students can see your card and request a chat.'],
  rejected: ['bad', 'Not approved. The PCC office will contact you.']
};

function AlumniForm({ user, initial, onSaved, onCancel }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null); // { blob, dataUrl } of a new upload
  const [d, setD] = useState(
    initial ?? {
      full_name: user.full_name, class_year: '', job_title: '', organization: '', major: '', college: '',
      college_country: '', field: FIELDS[0], topics: [], bio: '', session_ids: [], block_from: 0, block_to: 8, signature: '',
      photo_url: null, photo_y: 50, card_color: 'graphite'
    }
  );
  const [attest, setAttest] = useState(!!initial);
  const [sessions, setSessions] = useState([]);
  useEffect(() => { api.listSessions().then(setSessions); }, []);
  const set = k => e => setD(s => ({ ...s, [k]: e.target.value }));
  const setV = k => v => setD(s => ({ ...s, [k]: v }));
  const pick = async f => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Use a JPG, PNG or WebP photo.', true);
    if (f.size > 15 * 1024 * 1024) return toast('That photo is over 15 MB.', true);
    try { setPhoto(await shrinkPhoto(f)); } catch (e) { toast(e.message, true); }
  };
  const preview = { ...d, photo_url: photo ? photo.dataUrl : d.photo_url };
  const sessLabel = id => sessions.find(x => x.id === id)?.label ?? id;
  const toggle = (k, v) => setD(s => ({ ...s, [k]: s[k].includes(v) ? s[k].filter(x => x !== v) : [...s[k], v] }));

  const save = async e => {
    e.preventDefault();
    const err =
      (!d.session_ids.length && 'Choose at least one session.') ||
      (+d.block_to <= +d.block_from && 'Your end time must be after your start time.') ||
      (!d.topics.length && 'Pick at least one topic.') ||
      (!attest && 'Confirm the attendance statement.') ||
      (d.signature.trim().toLowerCase() !== d.full_name.trim().toLowerCase() && 'Your signature must match your full name.');
    if (err) return toast(err, true);
    setBusy(true);
    try {
      await api.saveAlumniProfile({ ...d, class_year: +d.class_year, block_from: +d.block_from, block_to: +d.block_to, photo_y: +d.photo_y }, photo?.blob ?? null);
      toast(initial ? 'Profile updated' : 'Registered. The PCC office will review your profile.');
      onSaved();
    } catch (e2) { toast(e2.message, true); } finally { setBusy(false); }
  };

  return (
    <div className="editor">
    <form className="card stack" onSubmit={save} style={{ gap: 6 }}>
      <h3>About you</h3>
      <div className="grid2">
        <div className="field"><label className="f" htmlFor="al-full_name">Full name</label><input id="al-full_name" required value={d.full_name} onChange={set('full_name')} /></div>
        <div className="field"><label className="f" htmlFor="al-class_year">ASFM class of</label><input id="al-class_year" required type="number" min="1950" max="2030" value={d.class_year} onChange={set('class_year')} /></div>
        <div className="field"><label className="f" htmlFor="al-job_title">Job title</label><input id="al-job_title" required value={d.job_title} onChange={set('job_title')} /></div>
        <div className="field"><label className="f" htmlFor="al-organization">Organization</label><input id="al-organization" required value={d.organization} onChange={set('organization')} /></div>
      </div>
      <div className="grid3">
        <div className="field"><label className="f" htmlFor="al-college">College</label><input id="al-college" required value={d.college} onChange={set('college')} placeholder="e.g. UT Austin" /></div>
        <div className="field"><label className="f" htmlFor="al-college_country">College country</label><input id="al-college_country" required value={d.college_country} onChange={set('college_country')} placeholder="e.g. United States" /></div>
        <div className="field"><label className="f" htmlFor="al-major">Major</label><input id="al-major" required value={d.major} onChange={set('major')} /></div>
      </div>
      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <div className="field"><label className="f">Field</label><Select ariaLabel="Field" value={d.field} onChange={setV('field')} options={FIELDS} /></div>
      </div>
      <div className="field">
        <label className="f">Topics you can speak on</label>
        <div className="checks">{TOPICS.map((t, i) => (
          <Check key={t} label={t} checked={d.topics.includes(i)} onChange={() => toggle('topics', i)} />
        ))}</div>
      </div>
      <div className="field">
        <label className="f" htmlFor="al-bio">What should students ask you about?</label>
        <textarea id="al-bio" required maxLength={600} value={d.bio} onChange={set('bio')} />
      </div>

      <hr className="divider" />
      <h3>Your card</h3>
      <p className="small mute" style={{ marginTop: -2 }}>This is what students see. The preview updates as you go.</p>
      <div className="field" style={{ marginTop: 10 }}>
        <label className="f">Photo</label>
        <div className="photo-row">
          <img src={avatarFor(preview, d.field)} alt="" style={{ objectPosition: `50% ${d.photo_y}%` }} />
          <label className="btn sec sm" style={{ cursor: 'pointer' }}>
            {preview.photo_url ? 'Change photo' : 'Upload photo'}
            <input type="file" className="sr-only" aria-label="Upload photo" accept="image/jpeg,image/png,image/webp" onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} />
          </label>
          {preview.photo_url && <button type="button" className="btn ghost sm" onClick={() => { setPhoto(null); setD(s => ({ ...s, photo_url: null })); }}>Remove</button>}
        </div>
        <div className="hint">A clear, friendly headshot works best. We shrink it before upload. Without one, your card shows your initials.</div>
      </div>
      {preview.photo_url && (
        <div className="field">
          <label className="f" htmlFor="py">Photo position</label>
          <input id="py" type="range" min="0" max="100" value={d.photo_y} onChange={e => setV('photo_y')(+e.target.value)} />
          <div className="hint">Slide to choose which part of the photo shows on the card.</div>
        </div>
      )}
      <div className="field">
        <label className="f">Card colour</label>
        <div className="swatches" role="group" aria-label="Card colour">
          {Object.entries(CARD_COLORS).map(([k, c]) => (
            <button key={k} type="button" className="swatch" title={c.label} aria-label={c.label} aria-pressed={d.card_color === k}
              style={{ background: `radial-gradient(circle at 35% 30%, ${c.glow}, ${c.base})` }} onClick={() => setV('card_color')(k)} />
          ))}
        </div>
      </div>

      <hr className="divider" />
      <h3>When you’re free</h3>
      <div className="field">
        <label className="f">Sessions you can join</label>
        <div className="checks">{sessions.map(s => (
          <Check key={s.id} label={s.label} checked={d.session_ids.includes(s.id)} onChange={() => toggle('session_ids', s.id)} />
        ))}</div>
      </div>
      <div className="grid2">
        <div className="field"><label className="f">Free from (Monterrey time)</label>
          <Select ariaLabel="Free from" value={+d.block_from} onChange={setV('block_from')} options={TIMES.slice(0, -1).map((t, i) => ({ value: i, label: t }))} /></div>
        <div className="field"><label className="f">Free until</label>
          <Select ariaLabel="Free until" value={+d.block_to} onChange={setV('block_to')} options={TIMES.map((t, i) => ({ value: i, label: t })).slice(1)} /></div>
      </div>
      <p className="hint" style={{ marginTop: -8 }}>One student per 30-minute block. {Math.max(0, d.block_to - d.block_from)} blocks per session.</p>

      <hr className="divider" />
      <h3>Code of conduct</h3>
      <CodeOfConduct who="alumni" />
      <div style={{ margin: '10px 0 14px' }}>
        <Check label="I have no history of failing courses or unexcused absences at ASFM." checked={attest} onChange={setAttest} />
      </div>
      <div className="field">
        <label className="f" htmlFor="al-signature">Signature</label>
        <input id="al-signature" required value={d.signature} onChange={set('signature')} placeholder={d.full_name} autoComplete="off" />
        <div className="hint">Type your full name to agree to the Code of Ethics &amp; Standards of Conduct.</div>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        {onCancel && <button type="button" className="btn sec" onClick={onCancel}>Cancel</button>}
        <button className="btn pri" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Register'}</button>
      </div>
    </form>
    <aside className="editor-preview" aria-label="Card preview">
      <span className="small dim">Live preview</span>
      <AlumCard a={preview} sessLabel={sessLabel} />
    </aside>
    </div>
  );
}

export default function AlumniHome({ user, section }) {
  const [me, setMe] = useState(undefined);
  const [chats, setChats] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [editing, setEditing] = useState(false);
  const load = () => Promise.all([api.getMyAlumniProfile(), api.myChats(), api.listSessions()]).then(([m, c, s]) => { setMe(m); setChats(c); setSessions(s); });
  useEffect(() => { load(); }, []);
  if (me === undefined) return <div className="empty">Loading…</div>;

  if (section === 'chats') {
    return (
      <div className="stack" style={{ gap: 20 }}>
        <div><span className="eyebrow">Your schedule</span><h1>My chats</h1></div>
        {chats.length
          ? chats.map(c => <ChatCard key={c.match_id} c={c} other={`With ${c.student_name}`} />)
          : <div className="card empty">No confirmed chats yet. You’ll get an email with the Google Meet link when the PCC office matches a student with you.</div>}
      </div>
    );
  }

  if (!me || editing) {
    return (
      <div className="stack" style={{ gap: 20 }}>
        <div>
          <span className="eyebrow">{me ? 'Edit profile' : 'Join as an alumnus'}</span>
          <h1>{me ? 'Your profile' : 'Give 15 minutes. Change a plan.'}</h1>
          {!me && <p className="lead">Tell students what you can speak about and when you’re free. The PCC office reviews every profile before students see it.</p>}
        </div>
        <AlumniForm user={user} initial={me} onSaved={() => { setEditing(false); load(); }} onCancel={me ? () => setEditing(false) : null} />
      </div>
    );
  }

  const [tone, msg] = STATUS[me.status];
  return (
    <div className="stack" style={{ gap: 20, maxWidth: 820 }}>
      <div><span className="eyebrow">Alumni</span><h1>Your profile</h1></div>
      <div className="card tight row" style={{ justifyContent: 'space-between' }}>
        <Status status={tone === 'ok' ? 'done' : tone === 'bad' ? 'failed' : 'running'} label={msg} />
        <button className="btn sec sm" onClick={() => setEditing(true)}><Pencil size={14} /> Edit profile</button>
      </div>
      <p className="small dim">This is the card students see.</p>
      <div style={{ maxWidth: 360 }}>
        <AlumCard a={me} sessLabel={id => sessions.find(x => x.id === id)?.label ?? id} />
      </div>
    </div>
  );
}
