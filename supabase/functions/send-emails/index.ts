// Sends every queued email whose send_at has passed. Called every minute by pg_cron (see README),
// so the 20-minutes-before reminders go out on time.
// Secrets: RESEND_API_KEY (from resend.com), CRON_SECRET (set during setup), MAIL_FROM (optional).
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const FROM = Deno.env.get('MAIL_FROM') ?? 'ASFM Coffee Chats <coffeechats@mail.asfm.edu.mx>';

type Row = { id: number; to_email: string; subject: string; body: string; attempts: number };

// Put a claimed row back for the next run. A problem that isn't the row's fault doesn't use up
// one of its attempts.
const release = (m: Row, countAttempt: boolean) =>
  supabase.from('email_queue')
    .update({ claimed_at: null, attempts: countAttempt ? m.attempts : Math.max(0, m.attempts - 1) })
    .eq('id', m.id);

Deno.serve(async req => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Forbidden', { status: 403 });
  }
  const key = Deno.env.get('RESEND_API_KEY');
  // No key yet: leave the queue untouched so nothing is marked failed before email is set up.
  if (!key) return Response.json({ sent: 0, waiting: 'RESEND_API_KEY not set' }, { status: 503 });

  // Claim due rows atomically, so two overlapping runs never send the same email twice.
  const { data, error } = await supabase.rpc('claim_due_emails', { p_limit: 50 });
  if (error) return new Response(error.message, { status: 500 });
  const due = (data ?? []) as Row[];

  let sent = 0, failed = 0, retry = 0;
  for (let i = 0; i < due.length; i++) {
    const m = due[i];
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
        body: JSON.stringify({ from: FROM, to: m.to_email, subject: m.subject, text: m.body })
      });
    } catch {
      await release(m, false); retry++; continue; // network trouble: try again next minute
    }
    if (res.ok) {
      const { error: e } = await supabase.from('email_queue').update({ sent_at: new Date().toISOString() }).eq('id', m.id);
      if (e) console.error('sent but not marked', m.id, e.message);
      sent++;
      continue;
    }
    const text = (await res.text()).slice(0, 500);
    if (res.status === 429 || res.status >= 500) {
      await release(m, false); retry++; // rate limit or Resend outage
    } else if (res.status === 401 || (res.status === 403 && /domain|verif/i.test(text))) {
      // Wrong key or sending domain not verified yet: that's setup, not these emails. Put this one
      // and every other claimed row back untouched, and stop.
      await Promise.all(due.slice(i).map(r => release(r, false)));
      return Response.json({ sent, failed, setup_problem: text }, { status: 500 });
    } else {
      failed++; // this email itself was refused (bad address, testing-mode recipient, ...)
      await supabase.from('email_queue').update({ error: text }).eq('id', m.id);
    }
  }
  return Response.json({ sent, failed, retry, checked: due.length });
});
