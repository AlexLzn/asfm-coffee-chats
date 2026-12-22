// Real backend. Every call runs as the signed-in user, so RLS in supabase/migrations decides
// what comes back. Nothing here is trusted for security; it only shapes data for the UI.
import { createClient } from '@supabase/supabase-js';
import { SCHOOL_DOMAIN } from '../constants.js';

const sb = import.meta.env.VITE_SUPABASE_URL
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
  : null;

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
// PostgREST returns at most 1000 rows per request: page through so nothing is silently cut off.
async function fetchAll(q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = must(await q().range(from, from + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
const uid = async () => (await sb.auth.getUser()).data.user?.id;

export const mode = 'live';

export async function getUser() {
  const id = await uid();
  if (!id) return null;
  return must(await sb.from('profiles').select('*').eq('id', id).single());
}

export async function signInWithGoogle() {
  // `hd` pre-selects ASFM accounts in Google's chooser. It is only a hint: the role trigger in
  // the database is what decides who is a student.
  must(
    await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname, queryParams: { prompt: 'select_account' } }
    })
  );
}
export const SCHOOL_HINT = SCHOOL_DOMAIN;

// Email sign-in is a 6-digit code (no passwords). Codes survive school mail scanners that
// "click" links in advance, and work when the email is read on a different device.
export async function sendEmailCode(email) {
  must(await sb.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + window.location.pathname }
  }));
}
export async function verifyEmailCode(email, code) {
  must(await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\D/g, ''), type: 'email' }));
}
export const setMyName = async name => must(await sb.rpc('set_my_name', { p_name: name }));

export const signOut = () => sb.auth.signOut();
export const onAuthChange = cb => sb.auth.onAuthStateChange(() => cb()).data.subscription.unsubscribe;


export const listSessions = async () => must(await sb.from('sessions').select('*').order('starts_on'));

export async function listAlumni() {
  const [rows, avail] = await Promise.all([
    sb.from('alumni').select('*').order('full_name').then(must),
    sb.rpc('alumni_availability').then(must)
  ]);
  return rows.map(a => ({
    ...a,
    availability: Object.fromEntries(
      avail.filter(x => x.alumni_id === a.id).map(x => [x.session_id, { taken: x.taken, requests: x.requests }])
    )
  }));
}

export async function getMyAlumniProfile() {
  return must(await sb.from('alumni').select('*').eq('id', await uid()).maybeSingle());
}

export async function saveAlumniProfile(data, photo) {
  const id = await uid();
  let photo_url = data.photo_url ?? null;
  if (photo) {
    const path = `${id}/photo-${Date.now()}`;
    must(await sb.storage.from('alumni-photos').upload(path, photo, { contentType: photo.type }));
    photo_url = sb.storage.from('alumni-photos').getPublicUrl(path).data.publicUrl;
  }
  const { status, availability, created_at, signed_at, ...row } = data;
  must(await sb.from('alumni').upsert({ ...row, id, photo_url }));
}

export async function myApplications() {
  return must(
    await sb
      .from('applications')
      .select('id,session_id,window_from,window_to,questions,consent_status,appeal_status,created_at,alumni(full_name,organization)')
      .order('created_at', { ascending: false })
  );
}

export async function submitApplication(app, letter) {
  const id = await uid();
  const ext = letter.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf';
  const letter_path = `${id}/${app.session_id}-${crypto.randomUUID()}.${ext}`;
  must(await sb.storage.from('consent-letters').upload(letter_path, letter, { contentType: letter.type }));
  must(await sb.from('applications').insert({ ...app, student_id: id, letter_path }));
}

export async function withdrawApplication(id) {
  const rows = must(await sb.from('applications').delete().eq('id', id).select('id'));
  if (!rows.length) throw new Error('This chat is already confirmed. Contact the PCC office to cancel it.');
}

export const myChats = async () => must(await sb.rpc('my_chats'));

// ------------------------------------------------------------------ PCC
export async function listApplicationsFull() {
  const [apps, records, approved] = await Promise.all([
    fetchAll(() => sb
      .from('applications')
      .select('*, student:profiles!applications_student_id_fkey(full_name,email), alumni(full_name)')
      .order('created_at').order('id')),
    fetchAll(() => sb.from('student_records').select('*').order('student_id')),
    fetchAll(() => sb.from('matches').select('id,student_id,session_id').eq('status', 'approved').order('id'))
  ]);
  return apps.map(a => ({
    ...a,
    // Grade level comes from PCC's records, never from the student, because grade 12 earns a bonus.
    grade: records.find(r => r.student_id === a.student_id)?.grade ?? null,
    record: records.find(r => r.student_id === a.student_id) ?? null,
    prior_chats: approved.filter(m => m.student_id === a.student_id && m.session_id !== a.session_id).length
  }));
}

export async function setRecord(student_id, rec) {
  must(await sb.from('student_records').upsert({ student_id, ...rec, updated_by: await uid(), updated_at: new Date().toISOString() }));
}

export async function importRecords(rows) {
  const emails = [...new Set(rows.map(r => r.email.toLowerCase()))];
  const people = [];
  for (let i = 0; i < emails.length; i += 100) {
    people.push(...must(await sb.from('profiles').select('id,email').in('email', emails.slice(i, i + 100))));
  }
  const me = await uid(), at = new Date().toISOString();
  const up = rows
    .map(r => ({ r, p: people.find(p => p.email === r.email.toLowerCase()) }))
    .filter(x => x.p)
    .map(({ r, p }) => ({ student_id: p.id, cl: r.cl, rl: r.rl, max_absences: r.abs, ...(r.grade ? { grade: r.grade } : {}), updated_by: me, updated_at: at }));
  for (let i = 0; i < up.length; i += 500) must(await sb.from('student_records').upsert(up.slice(i, i + 500)));
  return { updated: up.length, unknown: rows.length - up.length };
}

export const updateApplication = async (id, patch) =>
  must(await sb.from('applications').update({ ...patch, ...(patch.rubric ? { scored_by: await uid() } : {}) }).eq('id', id));

export async function letterUrl(path) {
  return must(await sb.storage.from('consent-letters').createSignedUrl(path, 120)).signedUrl;
}

export const setAlumniStatus = async (id, status) => must(await sb.from('alumni').update({ status }).eq('id', id));

export async function listMatches() {
  return must(
    await sb
      .from('matches')
      .select(
        '*, student:profiles!matches_student_id_fkey(full_name,grade), backup:profiles!matches_backup_student_id_fkey(full_name), alumni(full_name,field)'
      )
      .order('block')
  );
}

export async function saveProposedMatches(sessionId, matches, seed) {
  must(await sb.from('matches').delete().eq('session_id', sessionId).eq('status', 'proposed'));
  if (matches.length) {
    must(
      await sb.from('matches').insert(
        matches.map(({ breakdown, ...m }) => ({ ...m, breakdown, seed, status: 'proposed' }))
      )
    );
  }
}

export const cancelMatch = async id => must(await sb.rpc('cancel_match', { p_match: id }));
export const retryFailedEmails = async () => must(await sb.rpc('retry_failed_emails'));
export const approveMatch = async (id, link) => must(await sb.rpc('approve_match', { p_match: id, p_link: link }));

export const listEmails = async () =>
  must(await sb.from('email_queue').select('*').order('send_at', { ascending: false }).limit(500));

// ------------------------------------------------------------------ PCC settings
export const listStaff = async () => must(await sb.from('pcc_staff').select('email').order('email')).map(r => r.email);
export const addStaff = async email => must(await sb.from('pcc_staff').insert({ email: email.trim().toLowerCase() }));
export const removeStaff = async email => must(await sb.from('pcc_staff').delete().eq('email', email));
export const addSession = async s => must(await sb.from('sessions').insert(s));
export const setSessionOpen = async (id, apply_open) => must(await sb.from('sessions').update({ apply_open }).eq('id', id));
