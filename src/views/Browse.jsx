import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import SoftAurora from '../components/reactbits/SoftAurora.jsx';
import BlurText from '../components/reactbits/BlurText.jsx';
import CountUp from '../components/reactbits/CountUp.jsx';
import AlumCard from '../components/AlumCard.jsx';
import { Select, Shine } from '../components/kit.jsx';
import { api } from '../lib/api/index.js';
import { FIELDS } from '../lib/constants.js';
import { useToast } from '../lib/ui.jsx';

const uniq = xs => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));
const ALL = '';
const EMPTY = { q: '', field: ALL, college: ALL, country: ALL, major: ALL, session: ALL };
// Each reflective card is its own WebGL canvas; browsers cap a page at ~16, so show 9 at a time.
const PAGE = 9;

export const slotsLeft = (a, sid) => a.block_to - a.block_from - (a.availability?.[sid]?.taken ?? 0);
export const isOpen = (a, sessions) => a.session_ids.some(s => sessions.find(x => x.id === s)?.apply_open && slotsLeft(a, s) > 0);

export default function Browse({ user, onApply }) {
  const toast = useToast();
  const [alumni, setAlumni] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [mine, setMine] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(0);
  const set = k => v => { setF(s => ({ ...s, [k]: v ?? ALL })); setPage(0); };

  useEffect(() => {
    Promise.all([api.listAlumni(), api.listSessions(), user.role === 'student' ? api.myApplications() : []])
      .then(([a, s, m]) => { setAlumni(a.filter(x => x.status === 'approved')); setSessions(s); setMine(m); })
      .catch(e => toast(e.message, true));
  }, [toast, user.role]);

  const opts = useMemo(() => ({
    college: uniq((alumni ?? []).map(a => a.college)),
    country: uniq((alumni ?? []).map(a => a.college_country)),
    major: uniq((alumni ?? []).map(a => a.major))
  }), [alumni]);

  const list = useMemo(() => {
    if (!alumni) return [];
    const q = f.q.trim().toLowerCase();
    return alumni
      .filter(a =>
        (!f.field || a.field === f.field) &&
        (!f.college || a.college === f.college) &&
        (!f.country || a.college_country === f.country) &&
        (!f.major || a.major === f.major) &&
        (!f.session || a.session_ids.includes(f.session)) &&
        (!q || [a.full_name, a.organization, a.job_title, a.college, a.major, a.bio].join(' ').toLowerCase().includes(q))
      )
      .sort((x, y) => isOpen(y, sessions) - isOpen(x, sessions) || x.full_name.localeCompare(y.full_name));
  }, [alumni, f, sessions]);

  const active = Object.entries(f).filter(([k, v]) => v && k !== 'q');
  const sessLabel = id => sessions.find(s => s.id === id)?.label ?? id;
  const canApply = user.role === 'student';
  const appliedFor = sid => mine.some(m => m.session_id === sid);
  const seats = (alumni ?? []).reduce((n, a) => n + a.session_ids.reduce((m, s) => m + Math.max(0, slotsLeft(a, s)), 0), 0);
  const countries = uniq((alumni ?? []).map(a => a.college_country)).length;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice(page * PAGE, page * PAGE + PAGE);
  const opt = (all, xs) => [{ value: ALL, label: all }, ...xs.map(x => ({ value: x, label: x }))];

  const scrollToGrid = () => document.getElementById('alumni')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <section className="hero">
        <div className="hero-bg" aria-hidden="true">
          <SoftAurora color1="#e4ecff" color2="#3b6fd8" speed={0.35} brightness={0.85} scale={1.6} bandHeight={0.42} clickPulse={false} mouseInfluence={0.15} />
        </div>
        <div className="hero-in">
          <span className="eyebrow">Alumni coffee chats · 2027</span>
          <div className="hero-title" role="heading" aria-level={1}><BlurText text="Talk to someone who’s been there." animateBy="words" delay={90} direction="bottom" trigger="load" /></div>
          <p className="lead">Pick an alum by field, college, country or major and request a 15-minute call. Counselors check the details and send the Meet link.</p>
          <div className="row" style={{ gap: 14 }}>
            <Shine size="lg" onClick={scrollToGrid}>Browse alumni <ArrowRight size={17} /></Shine>
            <span className="small mute">{canApply ? 'Takes about four minutes to request.' : 'Viewing the student side.'}</span>
          </div>
          {alumni && (
            <div className="hero-stats">
              <div><b><CountUp to={alumni.length} duration={1.4} trigger="load" /></b><span>alumni signed up</span></div>
              <div><b><CountUp to={countries} duration={1.4} trigger="load" /></b><span>countries of study</span></div>
              <div><b><CountUp to={seats} duration={1.6} trigger="load" /></b><span>chat slots open</span></div>
            </div>
          )}
        </div>
      </section>

      <div className="wrap browse">
        <section id="alumni" className="stack" style={{ gap: 14, scrollMarginTop: 80 }}>
          <div className="section-head">
            <h2>Every alum</h2>
            <span className="small mute">{alumni ? `${list.length} of ${alumni.length}` : 'Loading…'}</span>
          </div>
          <div className="filters">
            <div className="search">
              <Search size={15} />
              <input placeholder="Search name, company, college…" value={f.q} onChange={e => set('q')(e.target.value)} aria-label="Search alumni" />
            </div>
            <Select size="sm" ariaLabel="Field" value={f.field} onChange={set('field')} options={opt('All fields', FIELDS)} />
            <Select size="sm" ariaLabel="College" value={f.college} onChange={set('college')} options={opt('Any college', opts.college)} menuWidth={260} />
            <Select size="sm" ariaLabel="College country" value={f.country} onChange={set('country')} options={opt('Any country', opts.country)} />
            <Select size="sm" ariaLabel="Major" value={f.major} onChange={set('major')} options={opt('Any major', opts.major)} />
            <Select size="sm" ariaLabel="Session" value={f.session} onChange={set('session')}
              options={[{ value: ALL, label: 'Any session' }, ...sessions.map(s => ({ value: s.id, label: s.label }))]} />
          </div>
          {(active.length > 0 || f.q) && (
            <div className="row">
              {active.map(([k, v]) => (
                <button key={k} className="chip" onClick={() => set(k)(ALL)}>
                  {k === 'session' ? sessLabel(v) : v} <X size={12} />
                </button>
              ))}
              <button className="btn ghost sm" onClick={() => { setF(EMPTY); setPage(0); }}>Clear all</button>
            </div>
          )}

          <div className="alumni-grid" style={{ marginTop: 8 }}>
            {shown.map(a => {
              const open = isOpen(a, sessions);
              const done = a.session_ids.every(appliedFor);
              return (
                <AlumCard key={a.id} a={a} open={open} sessLabel={sessLabel} slots={sid => slotsLeft(a, sid)}
                  action={canApply && open && (
                    <button className="btn pri sm" disabled={done} onClick={() => onApply(a)}>{done ? 'Requested' : 'Request'}</button>
                  )} />
              );
            })}
          </div>
          {pages > 1 && (
            <div className="pager">
              <button className="btn sec sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
              <span className="small mute">Page {page + 1} of {pages}</span>
              <button className="btn sec sm" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          )}
          {alumni && !list.length && <div className="empty card flat">No alumni match those filters. Try removing one.</div>}
        </section>
      </div>
    </>
  );
}
