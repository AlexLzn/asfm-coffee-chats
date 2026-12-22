// Sends every queued email whose send_at has passed. Called every minute by pg_cron (see README),
// so the 20-minutes-before reminders go out on time.
// Secrets: RESEND_API_KEY (from resend.com), CRON_SECRET (set during setup), MAIL_FROM (optional).
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const FROM = Deno.env.get('MAIL_FROM') ?? 'ASFM Coffee Chats <coffeechats@asfm.edu.mx>';

Deno.serve(async req => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Forbidden', { status: 403 });
  }
  const key = Deno.env.get('RESEND_API_KEY');
  // No key yet: leave the queue untouched so nothing is marked failed before email is set up.
  if (!key) return Response.json({ sent: 0, waiting: 'RESEND_API_KEY not set' }, { status: 503 });

  // Claim due rows atomically, so two overlapping runs never send the same email twice.
  const { data: due, error } = await supabase.rpc('claim_due_emails', { p_limit: 50 });
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0, failed = 0;
  for (const m of due ?? []) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: m.to_email, subject: m.subject, text: m.body })
    });
    if (res.ok) {
      sent++;
      await supabase.from('email_queue').update({ sent_at: new Date().toISOString() }).eq('id', m.id);
    } else if (res.status === 429 || res.status >= 500) {
      // Rate limit or Resend outage: release the claim and retry next minute.
      await supabase.from('email_queue').update({ claimed_at: null }).eq('id', m.id);
    } else {
      failed++;
      await supabase.from('email_queue').update({ error: (await res.text()).slice(0, 500) }).eq('id', m.id);
    }
  }
  return Response.json({ sent, failed, checked: due?.length ?? 0 });
});
