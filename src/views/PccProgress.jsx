import { useEffect, useState } from 'react';
import { api } from '../lib/api/index.js';
import { BLOCKS, blockTime } from '../lib/constants.js';
import { useToast } from '../lib/ui.jsx';
import { Select, Status } from '../components/kit.jsx';

export default function PccProgress() {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [sid, setSid] = useState('all');
  useEffect(() => {
    Promise.all([api.listSessions(), api.listApplicationsFull(), api.listMatches(), api.listEmails()])
      .then(([sessions, apps, matches, mail]) => setD({ sessions, apps, matches, mail }))
      .catch(e => toast(e.message, true));
  }, [toast]);
  if (!d) return <div className="empty">Loading…</div>;

  const label = id => d.sessions.find(s => s.id === id)?.label;
  const rows = d.sessions.filter(s => sid === 'all' || s.id === sid);
  const pairs = d.matches
    .filter(m => sid === 'all' || m.session_id === sid)
    .sort((a, b) => a.session_id.localeCompare(b.session_id) || a.block - b.block);
  const sent = (kind, id) => d.mail.filter(e => e.kind === kind && e.session_id === id && e.sent_at).length;

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="section-head">
        <div><span className="eyebrow">PCC only</span><h1>Progress</h1></div>
        <div style={{ width: 200 }}>
          <Select ariaLabel="Session" value={sid} onChange={setSid} align="right"
            options={[{ value: 'all', label: 'All sessions' }, ...d.sessions.map(s => ({ value: s.id, label: s.label }))]} />
        </div>
      </div>
      <div className="tbl" tabIndex={0} role="region" aria-label="Progress by session">
        <table>
          <thead><tr><th>Session</th><th>Applicants</th><th>Letters in</th><th>Matched</th><th>Approved</th><th>Reminders sent</th><th>Thank-yous sent</th></tr></thead>
          <tbody>
            {rows.map(s => {
              const a = d.apps.filter(x => x.session_id === s.id), m = d.matches.filter(x => x.session_id === s.id);
              return (
                <tr key={s.id}>
                  <td><b>{s.label}</b></td><td>{a.length}</td><td>{a.filter(x => x.consent_status === 'approved').length}</td>
                  <td>{m.length}</td><td>{m.filter(x => x.status === 'approved').length}</td>
                  <td>{sent('reminder', s.id)}</td><td>{sent('thanks', s.id)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>Matched pairs</h2>
      <div className="tbl" tabIndex={0} role="region" aria-label="Progress by student">
        <table>
          <thead><tr><th>Date</th><th>Block</th><th>Student</th><th>Alumnus</th><th>Backup</th><th>Link</th><th>Status</th></tr></thead>
          <tbody>
            {pairs.map(m => (
              <tr key={m.id}>
                <td>{label(m.session_id)}</td>
                <td>{BLOCKS[m.block]} <span className="small mute">{blockTime(m.block)}</span></td>
                <td>{m.student?.full_name}<div className="small mute">Grade {m.student?.grade}</div></td>
                <td>{m.alumni?.full_name}<div className="small mute">{m.alumni?.field}</div></td>
                <td>{m.backup?.full_name ?? '—'}</td>
                <td>{m.meet_link ? <a href={m.meet_link} target="_blank" rel="noopener noreferrer">{m.meet_link.replace('https://', '')}</a> : '—'}</td>
                <td><Status status={m.status === 'approved' ? 'done' : 'running'} label={m.status === 'approved' ? 'Approved' : 'Awaiting'} fontSize={13} /></td>
              </tr>
            ))}
            {!pairs.length && <tr><td colSpan={7} className="mute">No matches yet. Create them on the PCC desk.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
