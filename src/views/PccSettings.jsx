import { useCallback, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../lib/api/index.js';
import { useToast } from '../lib/ui.jsx';
import { Status } from '../components/kit.jsx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export default function PccSettings({ user }) {
  const toast = useToast();
  const [sessions, setSessions] = useState([]);
  const [staff, setStaff] = useState([]);
  const [date, setDate] = useState('');
  const [email, setEmail] = useState('');
  const [arming, setArming] = useState(null);

  const load = useCallback(() =>
    Promise.all([api.listSessions(), api.listStaff()]).then(([s, st]) => { setSessions(s); setStaff(st); }).catch(e => toast(e.message, true)), [toast]);
  useEffect(() => { load(); }, [load]);

  const add = async e => {
    e.preventDefault();
    if (!date) return toast('Pick the session date.', true);
    if (date < today()) return toast('Pick a date in the future.', true);
    const [y, m, d] = date.split('-');
    try {
      await api.addSession({ id: date, label: `${MONTHS[+m - 1]} ${+d}`, starts_on: date, apply_open: true });
      toast('Session added. Staff get a grade reminder two weeks before.');
      setDate(''); load();
    } catch (err) { toast(/duplicate|already/i.test(err.message) ? 'There is already a session on that date.' : err.message, true); }
  };
  const toggle = async s => {
    try { await api.setSessionOpen(s.id, !s.apply_open); load(); } catch (e) { toast(e.message, true); }
  };
  const addPerson = async e => {
    e.preventDefault();
    try { await api.addStaff(email); toast(`${email.trim().toLowerCase()} now has PCC access`); setEmail(''); load(); }
    catch (err) { toast(/duplicate|already/i.test(err.message) ? 'Already on the list.' : err.message, true); }
  };
  const remove = async e => {
    if (arming !== e) { setArming(e); setTimeout(() => setArming(a => (a === e ? null : a)), 4000); return; }
    setArming(null);
    try { await api.removeStaff(e); toast(`Removed ${e}`); load(); } catch (err) { toast(err.message, true); }
  };

  return (
    <div className="stack" style={{ gap: 28, maxWidth: 820 }}>
      <div><span className="eyebrow">PCC only</span><h1>Settings</h1></div>

      <section className="card stack">
        <div>
          <h2>Sessions</h2>
          <p className="small mute" style={{ marginTop: 4 }}>Close a session to stop new requests. Matching and existing requests keep working.</p>
        </div>
        <div className="tbl" tabIndex={0} role="region" aria-label="Sessions">
          <table style={{ minWidth: 0 }}>
            <thead><tr><th>Date</th><th>Requests</th><th /></tr></thead>
            <tbody>
              {sessions.map(s => (
                <tr key={s.id}>
                  <td><b>{s.label}</b> <span className="small dim">{s.starts_on}</span></td>
                  <td><Status status={s.apply_open ? 'done' : 'pending'} label={s.apply_open ? 'Open' : 'Closed'} fontSize={13} /></td>
                  <td style={{ textAlign: 'right' }}><button className="btn sec sm" onClick={() => toggle(s)}>{s.apply_open ? 'Close requests' : 'Reopen requests'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="row" onSubmit={add}>
          <label className="f" htmlFor="sd" style={{ margin: 0 }}>New session</label>
          <input id="sd" type="date" min={today()} value={date} onChange={e => setDate(e.target.value)} style={{ maxWidth: 200 }} />
          <button className="btn pri sm"><Plus size={14} /> Add session</button>
        </form>
      </section>

      <section className="card stack">
        <div>
          <h2>PCC staff</h2>
          <p className="small mute" style={{ marginTop: 4 }}>
            People on this list see the PCC desk, grades and parent letters. Add their school Google email; access starts the next time they open the site.
          </p>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {staff.map(e => (
            <div key={e} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{e}{e === user.email && <span className="small dim"> · you</span>}</span>
              {e !== user.email && (
                <button className="btn danger sm" onClick={() => remove(e)}><X size={13} /> {arming === e ? 'Click again to remove' : 'Remove'}</button>
              )}
            </div>
          ))}
        </div>
        <form className="row" onSubmit={addPerson}>
          <label className="f" htmlFor="se" style={{ margin: 0 }}>Add staff</label>
          <input id="se" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@asfm.edu.mx" style={{ maxWidth: 300 }} required />
          <button className="btn pri sm"><Plus size={14} /> Give PCC access</button>
        </form>
      </section>
    </div>
  );
}
