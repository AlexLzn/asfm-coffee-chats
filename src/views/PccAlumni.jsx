import { useEffect, useState } from 'react';
import { api } from '../lib/api/index.js';
import { TOPICS, rangeLabel } from '../lib/constants.js';
import { avatarFor, useToast } from '../lib/ui.jsx';

// Anyone with a Google account can register as an alumnus, so nobody is shown to students
// until PCC confirms they really are an ASFM graduate.
export default function PccAlumni({ onChange }) {
  const toast = useToast();
  const [list, setList] = useState(null);
  const load = () => api.listAlumni().then(setList).catch(e => toast(e.message, true));
  useEffect(() => { load(); }, []);
  const set = async (id, status) => {
    try { await api.setAlumniStatus(id, status); toast(status === 'approved' ? 'Approved: now visible to students' : 'Updated'); load(); onChange?.(); }
    catch (e) { toast(e.message, true); }
  };
  if (!list) return <div className="empty">Loading…</div>;
  const groups = [['pending', 'Waiting for review'], ['approved', 'Live'], ['rejected', 'Rejected']];
  return (
    <div className="stack" style={{ gap: 22 }}>
      <div><span className="eyebrow">PCC only</span><h1>Alumni review</h1>
        <p className="lead">Check each registration against the alumni records before students can see it.</p></div>
      {groups.map(([k, title]) => {
        const g = list.filter(a => a.status === k);
        if (!g.length && k !== 'pending') return null;
        return (
          <section key={k} className="stack">
            <h2>{title} <span className="mute small">({g.length})</span></h2>
            {!g.length && <div className="card empty">No one waiting.</div>}
            {g.map(a => (
              <div key={a.id} className="card acard">
                <div className="acard-top">
                  <img className="avatar" src={avatarFor(a, a.field)} alt="" />
                  <div style={{ flex: 1 }}>
                    <h3>{a.full_name} <span className="mute small">Class of {a.class_year}</span></h3>
                    <div className="meta">{a.job_title}, {a.organization} · {a.major}, {a.college} ({a.college_country})</div>
                    <div className="meta">Free {rangeLabel(a.block_from, a.block_to)} · {a.session_ids.length} sessions · signed “{a.signature}”</div>
                  </div>
                  <div className="row">
                    {k !== 'approved' && <button className="btn ok sm" onClick={() => set(a.id, 'approved')}>Approve</button>}
                    {k !== 'rejected' && <button className="btn danger sm" onClick={() => set(a.id, 'rejected')}>{k === 'approved' ? 'Hide' : 'Reject'}</button>}
                  </div>
                </div>
                {k === 'pending' && <><p className="bio">{a.bio}</p><div className="chips">{a.topics.map(i => <span key={i} className="chip">{TOPICS[i]}</span>)}</div></>}
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
