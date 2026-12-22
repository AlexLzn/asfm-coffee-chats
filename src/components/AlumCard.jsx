// The alumni card students browse. Same component for the browse grid and the alum's own live preview,
// so what an alum sees while customizing is exactly what students get.
import ReflectiveCard from './reactbits/ReflectiveCard.jsx';
import { TOPICS, rangeLabel } from '../lib/constants.js';

// Card colours an alum can pick. Keys are stored in alumni.card_color (checked by the database).
export const CARD_COLORS = {
  graphite: { label: 'Graphite', base: '#17171b', glow: '#3f3f46' },
  ocean: { label: 'Ocean', base: '#0d1626', glow: '#2f5ea8' },
  forest: { label: 'Forest', base: '#0c1a16', glow: '#2b7a62' },
  ember: { label: 'Ember', base: '#1d110c', glow: '#b0582a' },
  plum: { label: 'Plum', base: '#1a1020', glow: '#7a4aa0' },
  gold: { label: 'Gold', base: '#1b170c', glow: '#a8862e' }
};

const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export default function AlumCard({ a, sessLabel = id => id, slots, open = true, action, tilt = true }) {
  const c = CARD_COLORS[a.card_color] || CARD_COLORS.graphite;
  return (
    <ReflectiveCard
      theme="dark" width="100%" height={510} radius={22}
      enableTilt={tilt} tiltStrength={8} intro={false}
      glare={0} shine={0} metalness={0} bevel={0} roughness={1}
      style={{ '--rc-pad': '0px' }}
    >
      <div className="ac acard" data-name={a.full_name} style={{ '--ac-base': c.base, '--ac-glow': c.glow }}>
        <div className="ac-cover">
          {a.photo_url
            ? <img src={a.photo_url} alt={`Photo of ${a.full_name}`} style={{ objectPosition: `50% ${a.photo_y ?? 50}%` }} />
            : <div className="ac-mono" aria-hidden="true">{initials(a.full_name)}</div>}
          <div className="ac-top">
            <span className="ac-pill">Class of {a.class_year || '—'}</span>
            <span className={`ac-pill ac-open${open ? '' : ' full'}`}><i />{open ? 'Open' : 'Full'}</span>
          </div>
        </div>
        <div className="ac-body">
          <div>
            <div className="ac-name">{a.full_name || 'Your name'}</div>
            <div className="ac-role">{[a.job_title, a.organization].filter(Boolean).join(', ') || 'Job title, organization'}</div>
          </div>
          <p className="ac-bio">{a.bio || 'What students should ask you about.'}</p>
          <div className="ac-chips one">
            <span className="tint">{a.field}</span>
            {(a.topics ?? []).slice(0, 2).map(i => <span key={i}>{TOPICS[i]}</span>)}
          </div>
          <div className="ac-chips">
            {(a.session_ids ?? []).map(sid => {
              const left = slots ? slots(sid) : null;
              return (
                <span key={sid} className={left === null || left > 0 ? 'on' : 'off'}>
                  {sessLabel(sid)}{left === null ? '' : left > 0 ? ` · ${left} left` : ' · full'}
                </span>
              );
            })}
          </div>
          <div className="ac-foot">
            <div style={{ minWidth: 0 }}>
              <span className="ac-label">{a.college_country || 'Country'}</span>
              <span className="ac-value">{[a.major, a.college].filter(Boolean).join(' · ') || 'Major · College'}</span>
              <span className="ac-label" style={{ marginTop: 6 }}>Free {rangeLabel(a.block_from ?? 0, a.block_to ?? 1)}</span>
            </div>
            {action}
          </div>
        </div>
      </div>
    </ReflectiveCard>
  );
}
