import { useEffect, useState } from 'react';
import { api } from '../lib/api/index.js';
import { fmtWhen, useToast } from '../lib/ui.jsx';
import { Segment } from '../components/kit.jsx';

const KIND = { confirm: 'Confirmation', 'confirm-parent': 'Parent', reminder: 'Day-before reminder', 'reminder-soon': '20-min reminder', followup: 'Follow-up', cancel: 'Cancellation', thanks: 'Thank-you', grades: 'Grades reminder' };

export default function PccEmails() {
  const toast = useToast();
  const [mail, setMail] = useState(null);
  const [tab, setTab] = useState('scheduled');
  const load = () => api.listEmails().then(setMail).catch(e => toast(e.message, true));
  useEffect(() => { load(); }, [toast]);
  const retry = async () => {
    try { const n = await api.retryFailedEmails(); toast(`${n} email${n === 1 ? '' : 's'} queued to send again`); load(); } catch (e) { toast(e.message, true); }
  };
  if (!mail) return <div className="empty">Loading…</div>;
  const lists = {
    scheduled: mail.filter(m => !m.sent_at && !m.error).reverse(),
    sent: mail.filter(m => m.sent_at),
    failed: mail.filter(m => m.error)
  };
  return (
    <div className="stack" style={{ gap: 22 }}>
      <div><span className="eyebrow">PCC only</span><h1>Emails</h1>
        <p className="lead">Emails go only to matched students, their parents and alumni, and only after PCC approves a match. They come from the program’s sending address set up in Resend.</p></div>
      <div>
        <Segment size="md" value={tab} onChange={setTab}
          items={Object.entries(lists).map(([k, v]) => ({ value: k, label: `${k[0].toUpperCase() + k.slice(1)} · ${v.length}` }))} />
      </div>
      {tab === 'failed' && lists.failed.length > 0 && (
        <div className="note row" style={{ justifyContent: 'space-between' }}>
          <span>Failed emails usually mean the email key or sending domain isn’t set up yet. Fix that, then retry.</span>
          <button className="btn sec sm" onClick={retry}>Retry all failed</button>
        </div>
      )}
      {lists[tab].map(m => (
        <div key={m.id} className="card tight mail">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>{m.subject}</b>
            <span className="row"><span className="badge mute">{KIND[m.kind] ?? m.kind}</span><span className="small mute">{tab === 'sent' ? 'Sent' : 'Sends'} {fmtWhen(m.sent_at || m.send_at)}</span></span>
          </div>
          <div className="small mute">To {m.to_email}</div>
          <pre>{m.body}</pre>
          {m.error && <div className="small" style={{ color: 'var(--bad)' }}>{m.error}</div>}
        </div>
      ))}
      {!lists[tab].length && <div className="card empty">Nothing {tab}.</div>}
    </div>
  );
}
