import { createContext, useCallback, useContext, useState , useRef, useEffect} from 'react';
import { X } from 'lucide-react';
import SwipeToast from '../components/reactbits/SwipeToast.jsx';
import { MIN_GRADE, MAX_ABSENCES } from './constants.js';

// ---------- avatars: a portrait card when an alumnus has no photo yet
const PALETTES = {
  'Engineering/Tech': ['#0c1a33', '#3d6fb8'],
  Healthcare: ['#07241f', '#2f8a77'],
  'Business/Finance': ['#16162b', '#5b5f9e'],
  'Design/Arts': ['#2a1014', '#a2574c'],
  Law: ['#141416', '#5c5c66'],
  'Social Impact': ['#221d0b', '#9c8434'],
  Entrepreneurship: ['#26140a', '#b0672e']
};
const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export function avatarFor(person, field) {
  if (person?.photo_url) return person.photo_url;
  const [a, b] = PALETTES[field] || ['#141416', '#5c5c66'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="600" height="800" fill="url(#g)"/><circle cx="470" cy="150" r="190" fill="#fff" opacity=".07"/><circle cx="90" cy="690" r="240" fill="#000" opacity=".12"/><text x="300" y="455" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" font-size="180" font-weight="600" letter-spacing="-8" fill="#fff" fill-opacity=".92" text-anchor="middle">${initials(person?.full_name || '?')}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// ---------- toast
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const show = useCallback((msg, err = false) => setT({ msg, err, id: Math.random() }), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && (
        <SwipeToast
          key={t.id}
          title={t.msg}
          open
          onClose={() => setT(cur => (cur?.id === t.id ? null : cur))}
          background="#18181c"
          color="#fafafa"
          fuseColor={t.err ? '#f87171' : '#7cb4ff'}
          duration={t.err ? 5000 : 3000}
          width={360}
        />
      )}
    </ToastCtx.Provider>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('button')?.focus();
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const f = [...ref.current.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,iframe,[tabindex]:not([tabindex="-1"])')];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!ref.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, []);
  return (
    <div className="modal" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}>
        <div className="modal-head">
          <b>{title}</b>
          <button className="btn ghost" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- program documents (summaries)
export function CodeOfConduct({ who }) {
  return (
    <div className="doc" tabIndex={0} role="region" aria-label="Program document">
      <p><b>Core principles.</b> Be professional, courteous and respectful. The safety of minor students comes first. Be punctual and prepared, including research on the other person. Keep anything shared in the session confidential.</p>
      <p><b>Protocols.</b> Sessions happen only on the school’s Google Meet link, with the account you signed in with. Never share personal phone numbers or social handles for unmonitored contact. A student moderator or staff member may join and monitor. Sessions are not recorded. Give 24 hours’ notice if you cannot attend.</p>
      {who === 'alumni' ? (
        <p><b>Alumni standards.</b> Keep topics on education, career growth and industry trends. Don’t ask for students’ contact details or invite them to private meetings. Join with your camera on from a quiet, well-lit space.</p>
      ) : (
        <p><b>Student standards.</b> Hold Committed and Respectful Learner grades of {MIN_GRADE} or above and {MAX_ABSENCES} or fewer unexcused absences or tardies per class. Research your alumnus and submit 2–3 specific questions. If you fall short, you may appeal with extracurricular achievements or demonstrated passion. Join on time, listen, say thank you, and never ask for personal contact details.</p>
      )}
      <p><b>Enforcement.</b> Violations can end a session, disqualify you from future chats and, for students, lead to school disciplinary action.</p>
    </div>
  );
}

export function LiabilityLetter() {
  return (
    <div className="doc" tabIndex={0} role="region" aria-label="Program document">
      <p>Parents or legal guardians give permission for their child to take part in the ASFM Alumni Virtual Coffee Chat &amp; Mentorship Program. They acknowledge that ASFM staff cannot supervise every conversation with a mentor, release ASFM from liability, agree to supervise and keep open communication with their child, and agree to follow ASFM’s rules.</p>
      <p><b>To complete it:</b> print the letter, have both parents or guardians and a witness sign by hand, then scan or photograph it and upload it here. You can’t be matched until the PCC office approves it.</p>
    </div>
  );
}

export const fmtWhen = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
