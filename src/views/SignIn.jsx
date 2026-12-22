import { useEffect, useRef, useState } from 'react';
import { Coffee, Mail } from 'lucide-react';
import SoftAurora from '../components/reactbits/SoftAurora.jsx';
import { api } from '../lib/api/index.js';
import { useToast } from '../lib/ui.jsx';

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
  </svg>
);

export default function SignIn() {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const codeRef = useRef(null);
  useEffect(() => { if (sentTo) codeRef.current?.focus(); }, [sentTo]);

  const google = async () => {
    setBusy('google');
    try { await api.signInWithGoogle(); } catch (e) { toast(e.message, true); setBusy(''); }
  };
  const send = async e => {
    e.preventDefault(); setErr('');
    const v = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { setErr('Enter your full email address.'); return; }
    setBusy('send');
    try { await api.sendEmailCode(v); setSentTo(v); setCode(''); }
    catch (e2) {
      const m = e2.message || '';
      setErr(/rate|seconds/i.test(m) ? 'Too many codes asked for. Wait a minute, then try again.'
        : /invalid/i.test(m) ? 'That email address doesn’t look right. Check it and try again.'
        : /not authorized|smtp|sending/i.test(m) ? 'We couldn’t send the email right now. Use Google, or try again later.'
        : m);
    }
    setBusy('');
  };
  const verify = async e => {
    e.preventDefault(); setErr('');
    if (code.replace(/\D/g, '').length !== 6) { setErr('The code has 6 digits.'); return; }
    setBusy('verify');
    try { await api.verifyEmailCode(sentTo, code); }
    catch { setErr('That code didn’t work. Check the newest email, or send a new code.'); setBusy(''); }
  };

  return (
    <div className="signin">
      <div className="hero-bg" aria-hidden="true">
        <SoftAurora color1="#e4ecff" color2="#3b6fd8" speed={0.3} brightness={0.8} scale={1.6} bandHeight={0.42} clickPulse={false} mouseInfluence={0.12} />
      </div>
      <main className="signin-in">
        <div className="brand"><span className="brand-mark"><Coffee size={16} strokeWidth={2.2} /></span>ASFM Coffee Chats</div>
        <h1>Talk to someone who’s been there.</h1>
        <p className="lead">15-minute calls between ASFM students and alumni, run by the PCC office.</p>

        <div className="signin-box">
          {!sentTo ? (
            <>
              <button className="btn pri google" onClick={google} disabled={!!busy}>
                <GoogleMark /> {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
              </button>
              <div className="or"><span>or</span></div>
              <form onSubmit={send} className="signin-form" noValidate>
                <label className="f" htmlFor="si-email">Email</label>
                <div className="signin-row">
                  <input id="si-email" type="email" inputMode="email" autoComplete="email" placeholder="you@asfm.edu.mx"
                    value={email} onChange={e => { setEmail(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby="si-msg" />
                  <button className="btn sec" disabled={!!busy}><Mail size={16} /> {busy === 'send' ? 'Sending…' : 'Email me a code'}</button>
                </div>
              </form>
            </>
          ) : (
            <form onSubmit={verify} className="signin-form" noValidate>
              <label className="f" htmlFor="si-code">Check <b>{sentTo}</b>. Click the sign-in link in the email, or type its 6-digit code here.</label>
              <div className="signin-row">
                <input id="si-code" ref={codeRef} className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456"
                  value={code} onChange={e => { setCode(e.target.value.replace(/[^\d ]/g, '')); setErr(''); }} aria-invalid={!!err} aria-describedby="si-msg" />
                <button className="btn pri" disabled={!!busy}>{busy === 'verify' ? 'Checking…' : 'Sign in'}</button>
              </div>
              <div className="hint">It can take a minute. Check spam too. The email works for 10 minutes.</div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn ghost sm" onClick={() => { setSentTo(''); setErr(''); }}>Use a different email</button>
                <button type="button" className="btn ghost sm" disabled={!!busy} onClick={send}>Send a new code</button>
              </div>
            </form>
          )}
          <div id="si-msg" className="err" role="alert">{err}</div>
        </div>

        <div className="who-cards">
          <div><b>Students and staff</b><span>Use your @asfm.edu.mx account, with Google or an email code.</span></div>
          <div><b>Alumni</b><span>Use any email. The PCC office confirms you’re an ASFM graduate before students see your profile.</span></div>
        </div>
        <p className="small dim">No passwords. We only keep your name and email. Grades and parent letters are visible to the PCC office only.</p>
      </main>
    </div>
  );
}

export function NameStep({ user, onDone }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async e => {
    e.preventDefault(); setErr('');
    const n = name.trim().replace(/\s+/g, ' ');
    if (n.split(' ').length < 2) { setErr('Type your first and last name.'); return; }
    setBusy(true);
    try { await api.setMyName(n); onDone(); } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return (
    <div className="signin">
      <main className="signin-in">
        <div className="brand"><span className="brand-mark"><Coffee size={16} strokeWidth={2.2} /></span>ASFM Coffee Chats</div>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 42px)' }}>What’s your name?</h1>
        <p className="lead">Signed in as {user.email}. Use your real full name: it goes on your signature, and it’s what the PCC office and alumni see. You can set it only once.</p>
        <form onSubmit={save} className="signin-form" noValidate>
          <label className="f" htmlFor="nm">Full name</label>
          <div className="signin-row">
            <input id="nm" autoFocus autoComplete="name" value={name} onChange={e => { setName(e.target.value); setErr(''); }} placeholder="e.g. Valeria Montes" aria-invalid={!!err} aria-describedby="nm-msg" maxLength={80} />
            <button className="btn pri" disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
          </div>
          <div id="nm-msg" className="err" role="alert">{err}</div>
        </form>
        <button className="btn ghost sm" style={{ width: 'fit-content' }} onClick={() => api.signOut()}>Sign out</button>
      </main>
    </div>
  );
}
