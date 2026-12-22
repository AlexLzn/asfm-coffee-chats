import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3, Coffee, Settings, ClipboardList, Compass, Inbox, LogOut, Mail, MessagesSquare, UserCheck, UserRound
} from 'lucide-react';
import Dock from './components/Dock.jsx';
import { api } from './lib/api/index.js';
import { useToast } from './lib/ui.jsx';
import { Select } from './components/kit.jsx';
import Browse from './views/Browse.jsx';
import ApplyWizard from './views/ApplyWizard.jsx';
import MyRequests from './views/MyRequests.jsx';
import AlumniHome from './views/AlumniHome.jsx';
import PccDesk from './views/PccDesk.jsx';
import PccProgress from './views/PccProgress.jsx';
import PccAlumni from './views/PccAlumni.jsx';
import PccEmails from './views/PccEmails.jsx';
import PccSettings from './views/PccSettings.jsx';
import SignIn, { NameStep } from './views/SignIn.jsx';

const ic = I => <I size="1em" strokeWidth={1.8} />;

// Which screens each role can open. PCC screens are not rendered for anyone else, and the
// database refuses their queries anyway (RLS), so hiding them is convenience, not the lock.
const NAV = {
  student: [
    { key: 'browse', label: 'Find alumni', icon: Compass },
    { key: 'requests', label: 'My requests', icon: Inbox }
  ],
  alumni: [
    { key: 'profile', label: 'My profile', icon: UserRound },
    { key: 'chats', label: 'My chats', icon: MessagesSquare }
  ],
  pcc: [
    { key: 'desk', label: 'PCC desk', icon: ClipboardList },
    { key: 'progress', label: 'Progress', icon: BarChart3 },
    { key: 'review', label: 'Alumni review', icon: UserCheck },
    { key: 'emails', label: 'Emails', icon: Mail },
    { key: 'settings', label: 'Settings', icon: Settings },
    { key: 'browse', label: 'Student view', icon: Compass }
  ]
};


export default function App() {
  const toast = useToast();
  const [user, setUser] = useState(undefined);
  const [view, setView] = useState(null);
  const [applyTo, setApplyTo] = useState(null);
  const [pendingAlumni, setPendingAlumni] = useState(0);

  const load = useCallback(async () => {
    try {
      const u = await api.getUser();
      setUser(u);
      setView(v => (u && NAV[u.role].some(n => n.key === v) ? v : u ? NAV[u.role][0].key : null));
      if (u?.role === 'pcc') setPendingAlumni((await api.listAlumni()).filter(a => a.status === 'pending').length);
    } catch (e) {
      toast(e.message, true);
      setUser(null);
    }
  }, [toast]);

  useEffect(() => {
    load();
    return api.onAuthChange(load);
  }, [load]);

  useEffect(() => {
    if (user !== null) return;
    if (api.mode === 'demo') api.signInAs(api.PERSONAS[0].id);
  }, [user, toast]);

  const go = useCallback(k => { setApplyTo(null); setView(k); window.scrollTo(0, 0); }, []);

  const items = useMemo(() => {
    if (!user) return [];
    return [
      ...NAV[user.role].map(n => ({
        icon: ic(n.icon),
        label: n.label,
        active: view === n.key && !applyTo,
        badge: n.key === 'review' && pendingAlumni ? pendingAlumni : undefined,
        onClick: () => go(n.key)
      })),
      ...(api.mode === 'live' ? [{ separator: true }, { icon: ic(LogOut), label: 'Sign out', onClick: () => api.signOut() }] : [])
    ];
  }, [user, view, applyTo, pendingAlumni, go]);

  // Demo: no login screen, open as the first demo person and let the top bar switch roles.
  // Live: signed-out visitors get the sign-in screen (Google or an email code).
  if (user === null && api.mode === 'live') return <SignIn />;
  if (!user) return <div className="empty" style={{ paddingTop: 120 }}>Loading…</div>;
  if (api.mode === 'live' && user.name_confirmed === false) return <NameStep user={user} onDone={load} />;

  const screen = applyTo ? (
    <ApplyWizard user={user} alumnus={applyTo} onDone={() => go('requests')} onCancel={() => setApplyTo(null)} />
  ) : (
    {
      browse: <Browse user={user} onApply={a => { setApplyTo(a); window.scrollTo(0, 0); }} />,
      requests: <MyRequests onBrowse={() => go('browse')} />,
      profile: <AlumniHome user={user} section="profile" />,
      chats: <AlumniHome user={user} section="chats" />,
      desk: <PccDesk />,
      progress: <PccProgress />,
      review: <PccAlumni onChange={load} />,
      emails: <PccEmails />,
      settings: <PccSettings user={user} />
    }[view]
  );

  return (
    <>
      {api.mode === 'demo' && (
        <div className="demo-bar">
          Demo mode: data stays in this browser. Don’t enter real student data.
          <button onClick={() => { api.resetDemo(); toast('Demo data reset'); }}>Reset demo</button>
        </div>
      )}
      <header className="topbar">
        <div className="topbar-in">
          <div className="brand"><span className="brand-mark"><Coffee size={16} strokeWidth={2.2} /></span>ASFM Coffee Chats</div>
          <div className="spacer" />
          {api.mode === 'demo' ? (
            <div className="who">
              <span className="hide-sm">Viewing as</span>
              <div className="who-select">
                <Select
                  size="sm" align="right" menuWidth={260} ariaLabel="Viewing as"
                  value={user.id}
                  onChange={async id => { await api.signInAs(id); setApplyTo(null); setView(null); load(); }}
                  options={api.PERSONAS.map(p => ({ value: p.id, label: p.full_name, tag: p.role === 'pcc' ? 'PCC' : p.role === 'alumni' ? 'Alum' : 'Student' }))}
                />
              </div>
            </div>
          ) : (
            <div className="who">
              <span className="role-pill">{user.role === 'pcc' ? 'PCC' : user.role}</span>
              <b>{user.full_name}</b>
            </div>
          )}
        </div>
      </header>
      <main key={view + (applyTo?.id ?? '')} className={view === 'browse' && !applyTo ? 'bleed' : ''}>{screen}</main>
      <div className="dock-host">
        <Dock
          items={items}
          theme="dark"
          baseItemSize={46}
          magnification={typeof window !== 'undefined' && window.matchMedia('(max-width: 640px), (pointer: coarse)').matches ? 46 : 64}
          panelHeight={62}
          accentColor="#7cb4ff"
        />
      </div>
    </>
  );
}
