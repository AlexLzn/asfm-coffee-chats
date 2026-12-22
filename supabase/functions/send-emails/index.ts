// Sends every queued email whose send_at has passed. Called every minute by pg_cron (see README),
// so the 20-minutes-before reminders go out on time.
//
// Two ways to send, picked by the MAIL_PROVIDER secret:
//   smtp   (default while SMTP_PASS is set): any SMTP account, e.g. a Gmail account with an app password.
//          Secrets: SMTP_USER, SMTP_PASS, optional SMTP_HOST (smtp.gmail.com), SMTP_PORT (465), MAIL_FROM.
//   resend (once the school's domain is verified in Resend): secrets RESEND_API_KEY, MAIL_FROM.
// Switching is one secret: set MAIL_PROVIDER=resend (and MAIL_FROM to the school address). No redeploy.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type Row = { id: number; to_email: string; subject: string; body: string; attempts: number };
// ok: sent. retry: try again next minute. setup: the account/domain is the problem, stop this run.
// bad: this email itself was refused.
type Outcome = { kind: 'ok' } | { kind: 'retry' } | { kind: 'setup'; why: string } | { kind: 'bad'; why: string };

// Put a claimed row back for the next run. A problem that isn't the row's fault doesn't use up one
// of its attempts.
const release = (m: Row, countAttempt: boolean) =>
  supabase.from('email_queue')
    .update({ claimed_at: null, attempts: countAttempt ? m.attempts : Math.max(0, m.attempts - 1) })
    .eq('id', m.id);

function resendSender(key: string, from: string) {
  return async (m: Row): Promise<Outcome> => {
    let res: Response;
    try {
      res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          // If we crash after Resend accepted it, the retry is recognised and not sent twice.
          'Idempotency-Key': `email-queue-${m.id}`
        },
        body: JSON.stringify({ from, to: m.to_email, subject: m.subject, text: m.body })
      });
    } catch { return { kind: 'retry' }; }
    if (res.ok) return { kind: 'ok' };
    const why = (await res.text()).slice(0, 500);
    if (res.status === 429 || res.status >= 500) return { kind: 'retry' };
    if (res.status === 401 || (res.status === 403 && /domain|verif/i.test(why))) return { kind: 'setup', why };
    return { kind: 'bad', why };
  };
}

function smtpSender(user: string, pass: string, from: string) {
  const port = Number(Deno.env.get('SMTP_PORT') ?? 465);
  const t = nodemailer.createTransport({
    host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com',
    port, secure: port === 465,
    auth: { user, pass },
    pool: true, maxConnections: 1,
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000
  });
  return async (m: Row): Promise<Outcome> => {
    try {
      await t.sendMail({
        from, to: m.to_email, subject: m.subject, text: m.body,
        messageId: `<email-queue-${m.id}@asfm-coffee-chats>`
      });
      return { kind: 'ok' };
    } catch (e) {
      const err = e as { code?: string; responseCode?: number; message?: string };
      const why = String(err.message ?? e).slice(0, 500);
      if (err.code === 'EAUTH' || err.responseCode === 535 || err.responseCode === 534) return { kind: 'setup', why };
      // 550/553 etc: this recipient was refused. 4xx and connection trouble: try again later.
      if (err.code === 'EENVELOPE' || (err.responseCode && err.responseCode >= 550)) {
        // Gmail's daily sending limit also answers 550 ("Daily user sending limit exceeded"): wait it out.
        return /limit|quota|rate/i.test(why) ? { kind: 'setup', why } : { kind: 'bad', why };
      }
      return { kind: 'retry' };
    }
  };
}

Deno.serve(async req => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Forbidden', { status: 403 });
  }

  const smtpUser = Deno.env.get('SMTP_USER'), smtpPass = Deno.env.get('SMTP_PASS');
  const key = Deno.env.get('RESEND_API_KEY');
  const provider = Deno.env.get('MAIL_PROVIDER') ?? (smtpPass ? 'smtp' : 'resend');
  let send: (m: Row) => Promise<Outcome>;
  if (provider === 'smtp') {
    // No account yet: leave the queue untouched so nothing is marked failed before email is set up.
    if (!smtpUser || !smtpPass) return Response.json({ waiting: 'SMTP_USER / SMTP_PASS not set' }, { status: 503 });
    send = smtpSender(smtpUser, smtpPass, Deno.env.get('MAIL_FROM') ?? `ASFM Coffee Chats <${smtpUser}>`);
  } else {
    if (!key) return Response.json({ waiting: 'RESEND_API_KEY not set' }, { status: 503 });
    send = resendSender(key, Deno.env.get('MAIL_FROM') ?? 'ASFM Coffee Chats <coffeechats@mail.asfm.edu.mx>');
  }

  // Claim due rows atomically, so two overlapping runs never send the same email twice.
  const { data, error } = await supabase.rpc('claim_due_emails', { p_limit: 50 });
  if (error) return new Response(error.message, { status: 500 });
  const due = (data ?? []) as Row[];

  let sent = 0, failed = 0, retry = 0;
  for (let i = 0; i < due.length; i++) {
    const m = due[i];
    const r = await send(m);
    if (r.kind === 'ok') {
      const { error: e } = await supabase.from('email_queue').update({ sent_at: new Date().toISOString() }).eq('id', m.id);
      if (e) console.error('sent but not marked', m.id, e.message);
      sent++;
    } else if (r.kind === 'retry') {
      await release(m, false); retry++;
    } else if (r.kind === 'setup') {
      // Wrong password, unverified domain or daily limit: that's the account, not these emails.
      // Put this one and every other claimed row back untouched, and stop.
      await Promise.all(due.slice(i).map(x => release(x, false)));
      return Response.json({ provider, sent, failed, setup_problem: r.why }, { status: 500 });
    } else {
      failed++;
      await supabase.from('email_queue').update({ error: r.why }).eq('id', m.id);
    }
  }
  return Response.json({ provider, sent, failed, retry, checked: due.length });
});
