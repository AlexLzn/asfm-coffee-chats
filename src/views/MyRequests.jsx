import { useCallback, useEffect, useState } from 'react';
import { Video } from 'lucide-react';
import { api } from '../lib/api/index.js';
import { blockTime, rangeLabel } from '../lib/constants.js';
import { useToast } from '../lib/ui.jsx';
import { Status } from '../components/kit.jsx';

export function ChatCard({ c, other }) {
  return (
    <div className="card match">
      <div className="blk"><b>{c.session_label.split(' ')[1] ?? ''}</b><span>{c.session_label.split(' ')[0]}</span></div>
      <div>
        <h3>{other}</h3>
        <div className="small mute">{c.session_label} · {blockTime(c.block)} Monterrey time</div>
        {c.questions?.length > 0 && <ol className="questions small" style={{ marginTop: 8 }}>{c.questions.map((q, i) => <li key={i}>{q}</li>)}</ol>}
      </div>
      <a className="btn pri" href={c.meet_link} target="_blank" rel="noopener noreferrer"><Video size={16} /> Join Google Meet</a>
    </div>
  );
}

export default function MyRequests({ onBrowse }) {
  const toast = useToast();
  const [apps, setApps] = useState(null);
  const [chats, setChats] = useState([]);
  const [sessions, setSessions] = useState([]);

  const load = useCallback(() =>
    Promise.all([api.myApplications(), api.myChats(), api.listSessions()])
      .then(([a, c, s]) => { setApps(a); setChats(c); setSessions(s); })
      .catch(e => toast(e.message, true)), [toast]);
  useEffect(() => { load(); }, [load]);

  const [arming, setArming] = useState(null);
  const withdraw = async id => {
    if (arming !== id) { setArming(id); setTimeout(() => setArming(a => (a === id ? null : a)), 4000); return; }
    setArming(null);
    try { await api.withdrawApplication(id); toast('Request withdrawn'); load(); } catch (e) { toast(e.message, true); }
  };

  const label = id => sessions.find(s => s.id === id)?.label ?? id;
  const confirmedIds = new Set(chats.map(c => c.session_id));

  return (
    <div className="stack" style={{ gap: 28 }}>
      <div>
        <span className="eyebrow">Your coffee chats</span>
        <h1>My requests</h1>
      </div>

      {chats.length > 0 && (
        <section className="stack">
          <h2>Confirmed</h2>
          {chats.map(c => <ChatCard key={c.match_id} c={c} other={`With ${c.alumni_name}`} />)}
        </section>
      )}

      <section className="stack">
        <h2>Requests</h2>
        {apps && !apps.length && (
          <div className="card empty">
            <p>You haven’t requested a chat yet.</p>
            <button className="btn pri" style={{ marginTop: 14 }} onClick={onBrowse}>Find an alumnus</button>
          </div>
        )}
        {apps?.map(a => {
          const confirmed = confirmedIds.has(a.session_id);
          const consent = a.consent_status;
          const steps = [
            { t: 'Request sent', done: true },
            { t: consent === 'rejected' ? 'Letter needs fixing' : 'Parent letter approved', done: consent === 'approved', failed: consent === 'rejected' },
            { t: 'Grades checked', done: consent === 'approved' && confirmed },
            { t: 'Matched & confirmed', done: confirmed }
          ];
          const now = steps.findIndex(s => !s.done);
          return (
            <div key={a.id} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h3>{a.alumni?.full_name}</h3>
                  <div className="small mute">{label(a.session_id)} · you’re free {rangeLabel(a.window_from, a.window_to)}</div>
                </div>
                <div className="row">
                  {consent === 'rejected' && <span className="badge bad">Letter rejected: contact PCC</span>}
                  {a.appeal_status === 'pending' && <span className="badge warn">Appeal in review</span>}
                  {!confirmed && <button className="btn danger sm" onClick={() => withdraw(a.id)}>{arming === a.id ? 'Click again to withdraw' : 'Withdraw'}</button>}
                </div>
              </div>
              <div className="pipeline">
                {steps.map((s, i) => (
                  <div key={s.t} className="pipe">
                    <Status status={s.failed ? 'failed' : s.done ? 'done' : i === now ? 'running' : 'pending'} label={s.t} size={17} fontSize={13} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
