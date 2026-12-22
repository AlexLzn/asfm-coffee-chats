-- Fixes from the pre-launch security review.

-- ---------------------------------------------------------------- sign-up: Google only, real names
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e text := lower(new.email);
  n text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  r text;
begin
  -- Only Google accounts. Email/password, magic link, phone and anonymous sign-ups are refused
  -- even if someone turns those providers on by mistake.
  if coalesce(new.raw_app_meta_data ->> 'provider', '') <> 'google' then
    raise exception 'Sign in with Google';
  end if;
  if exists (select 1 from pcc_staff where email = e) then r := 'pcc';
  elsif e like '%@asfm.edu.mx' then r := 'student';
  else r := 'alumni';
  end if;
  if length(n) < 2 then n := split_part(e, '@', 1); end if;
  insert into profiles (id, email, full_name, role) values (new.id, e, left(n, 100), r);
  return new;
end $$;

-- Names come from Google and can't be edited in the app, so signatures and emails can be trusted.
-- Grade is set by PCC in student_records, not by the student.
drop policy if exists "update own profile" on public.profiles;
revoke update on public.profiles from authenticated;
alter table public.profiles add constraint profiles_name_len check (length(full_name) between 1 and 100);

-- ---------------------------------------------------------------- PCC-verified grade level
alter table public.student_records add column grade int check (grade between 9 and 12);

-- ---------------------------------------------------------------- alumni: re-review after edits
create or replace function public.alumni_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pcc() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
    else
      new.id := old.id;
      -- Anything students see changed: back to PCC review before it shows again.
      if (new.full_name, new.bio, new.photo_url, new.job_title, new.organization, new.major, new.college,
          new.college_country, new.field, new.class_year)
         is distinct from
         (old.full_name, old.bio, old.photo_url, old.job_title, old.organization, old.major, old.college,
          old.college_country, old.field, old.class_year)
      then new.status := case when old.status = 'rejected' then 'rejected' else 'pending' end;
      else new.status := old.status;
      end if;
    end if;
    if lower(trim(new.signature)) <> lower(trim(new.full_name)) then
      raise exception 'Signature must match full name';
    end if;
    if new.photo_url is not null and new.photo_url not like
       'https://cjblmfwwjgddcfojycjj.supabase.co/storage/v1/object/public/alumni-photos/' || new.id::text || '/%' then
      raise exception 'Upload the photo through the app';
    end if;
  end if;
  return new;
end $$;

-- Photos: alumni only, own folder, and they can delete their old ones.
drop policy if exists "alumni upload own photo" on storage.objects;
drop policy if exists "alumni replace own photo" on storage.objects;
create policy "alumni upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'alumni-photos' and (storage.foldername(name))[1] = auth.uid()::text
              and public.my_role() = 'alumni');
create policy "alumni delete own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'alumni-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- applications: stricter checks
create or replace function public.applications_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare q text; me profiles;
begin
  if public.is_pcc() then return new; end if;
  if tg_op <> 'INSERT' then raise exception 'Only PCC can change an application'; end if;
  select * into me from profiles where id = auth.uid();
  if array_length(new.questions, 1) not between 2 and 3 then raise exception 'Give 2 or 3 questions'; end if;
  foreach q in array new.questions loop
    if length(trim(q)) < 10 or length(q) > 400 then raise exception 'Each question must be 10–400 characters'; end if;
  end loop;
  if lower(trim(new.signature)) <> lower(trim(me.full_name)) then raise exception 'Signature must match your name'; end if;
  if lower(new.parent_email) = me.email or lower(new.parent_email) like '%@asfm.edu.mx' then
    raise exception 'Use your parent’s personal email';
  end if;
  if new.letter_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]+$')
     or not exists (select 1 from storage.objects o where o.bucket_id = 'consent-letters' and o.name = new.letter_path) then
    raise exception 'Letter must be your own upload';
  end if;
  if not exists (select 1 from sessions s where s.id = new.session_id and s.apply_open) then raise exception 'Session closed'; end if;
  if not exists (select 1 from alumni a where a.id = new.alumni_id and a.status = 'approved' and new.session_id = any (a.session_ids)) then
    raise exception 'That alumnus is not available in that session';
  end if;
  new.student_id := auth.uid();
  new.consent_status := 'pending';
  new.appeal_status := case when coalesce(trim(new.appeal), '') = '' then 'none' else 'pending' end;
  new.rubric := null;
  new.scored_by := null;
  return new;
end $$;

-- ---------------------------------------------------------------- matches: approved ones are locked
drop policy if exists "PCC manages matches" on public.matches;
create policy "PCC reads matches" on public.matches for select to authenticated using (public.is_pcc());
create policy "PCC proposes matches" on public.matches for insert to authenticated
  with check (public.is_pcc() and status = 'proposed');
create policy "PCC edits proposed matches" on public.matches for update to authenticated
  using (public.is_pcc() and status = 'proposed') with check (public.is_pcc() and status = 'proposed');
create policy "PCC deletes proposed matches" on public.matches for delete to authenticated
  using (public.is_pcc() and status = 'proposed');
alter table public.matches add constraint matches_approved_has_link check (status <> 'approved' or meet_link is not null);

create or replace function public.approve_match(p_match uuid, p_link text) returns void
language plpgsql security definer set search_path = public as $$
declare
  m matches; s sessions; a alumni; st profiles; ap applications;
  al_email text; info text; tz text := 'America/Monterrey'; start_at timestamptz;
begin
  if not public.is_pcc() then raise exception 'PCC only'; end if;
  if p_link is null or p_link !~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$' then
    raise exception 'Paste a Google Meet link like https://meet.google.com/abc-defg-hij';
  end if;
  select * into m from matches where id = p_match for update;
  if m.id is null then raise exception 'No such match'; end if;
  if m.status = 'approved' then raise exception 'Already approved'; end if;
  select * into s from sessions where id = m.session_id;
  select * into a from alumni where id = m.alumni_id;
  select email into al_email from profiles where id = a.id;
  select * into st from profiles where id = m.student_id;
  select * into ap from applications where id = m.application_id;
  if ap.student_id <> m.student_id or ap.alumni_id <> m.alumni_id or ap.session_id <> m.session_id then
    raise exception 'This match doesn’t fit its application. Run Match students again.';
  end if;
  if ap.consent_status <> 'approved' then raise exception 'Approve the parent letter first'; end if;
  if a.status <> 'approved' then raise exception 'This alumnus is not approved'; end if;
  if s.starts_on < (now() at time zone tz)::date then raise exception 'This session is over'; end if;
  start_at := (s.starts_on::timestamp + time '08:00' + make_interval(mins => 30 * m.block)) at time zone tz;

  update matches set status = 'approved', meet_link = p_link, approved_by = auth.uid(), approved_at = now()
  where id = p_match;

  info := format('%s, %s Monterrey time. Google Meet: %s', s.label, block_label(m.block), p_link);

  insert into email_queue (to_email, subject, body, kind, session_id, match_id, send_at)
  select * from (values
    (st.email, format('Your coffee chat with %s', a.full_name),
     format('You are confirmed: %s' || E'\n\n' || 'Join with your ASFM Google account. Be on time and bring your questions.', info),
     'confirm', s.id, m.id, now()),
    (ap.parent_email, format('%s''s coffee chat is confirmed', st.full_name),
     format('The PCC office approved %s''s chat with ASFM alumnus %s: %s' || E'\n\n' ||
            'A school moderator may join. Sessions are not recorded.', st.full_name, a.full_name, info),
     'confirm-parent', s.id, m.id, now()),
    (al_email, format('Coffee chat confirmed with %s', st.full_name),
     format('%s' || E'\n\n' || 'Their questions:' || E'\n- ' || '%s', info, array_to_string(ap.questions, E'\n- ')),
     'confirm', s.id, m.id, now()),
    (st.email, format('Reminder: coffee chat with %s tomorrow', a.full_name), 'Tomorrow: ' || info,
     'reminder', s.id, m.id, ((s.starts_on - 1)::timestamp + time '08:00') at time zone tz),
    (al_email, format('Reminder: coffee chat with %s tomorrow', st.full_name), 'Tomorrow: ' || info,
     'reminder', s.id, m.id, ((s.starts_on - 1)::timestamp + time '08:00') at time zone tz),
    (st.email, format('Starting in 20 minutes: your chat with %s', a.full_name), 'In 20 minutes: ' || info,
     'reminder-soon', s.id, m.id, start_at - interval '20 minutes'),
    (al_email, format('Starting in 20 minutes: your chat with %s', st.full_name), 'In 20 minutes: ' || info,
     'reminder-soon', s.id, m.id, start_at - interval '20 minutes'),
    (st.email, format('How did your chat with %s go?', a.full_name),
     format('Thanks for taking part in ASFM Coffee Chats. A short thank-you email to %s goes a long way, and the PCC office would love to hear what you learned.', a.full_name),
     'followup', s.id, m.id, start_at + interval '1 hour')
  ) v(to_email, subject, body, kind, session_id, match_id, send_at)
  -- A late approval doesn't send "tomorrow" or "in 20 minutes" after the fact.
  where v.kind like 'confirm%' or v.send_at > now();

  perform pg_advisory_xact_lock(hashtext('thanks:' || al_email || ':' || s.id));
  if not exists (select 1 from email_queue q where q.kind = 'thanks' and q.to_email = al_email and q.session_id = s.id) then
    insert into email_queue (to_email, subject, body, kind, session_id, match_id, send_at)
    values (al_email, 'Thank you from ASFM',
            'Thank you for talking with ASFM students today. Your time shaped their next steps.',
            'thanks', s.id, null, greatest(now(), (s.starts_on::timestamp + time '12:30') at time zone tz));
  end if;
end $$;

-- PCC cancels an approved chat: unsent reminders are dropped and everyone is told.
create or replace function public.cancel_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m matches; s sessions; a alumni; st profiles; ap applications; al_email text; info text;
begin
  if not public.is_pcc() then raise exception 'PCC only'; end if;
  select * into m from matches where id = p_match for update;
  if m.id is null then raise exception 'No such match'; end if;
  select * into s from sessions where id = m.session_id;
  select * into a from alumni where id = m.alumni_id;
  select email into al_email from profiles where id = a.id;
  select * into st from profiles where id = m.student_id;
  select * into ap from applications where id = m.application_id;
  delete from email_queue where match_id = m.id and sent_at is null;
  if m.status = 'approved' then
    info := format('%s, %s Monterrey time', s.label, block_label(m.block));
    insert into email_queue (to_email, subject, body, kind, session_id, send_at) values
      (st.email, format('Cancelled: coffee chat with %s', a.full_name), 'This chat is cancelled: ' || info || '. The PCC office will contact you.', 'cancel', s.id, now()),
      (ap.parent_email, format('Cancelled: %s''s coffee chat', st.full_name), 'This chat is cancelled: ' || info || '.', 'cancel', s.id, now()),
      (al_email, format('Cancelled: coffee chat with %s', st.full_name), 'This chat is cancelled: ' || info || '. Thank you for your flexibility.', 'cancel', s.id, now());
    -- No more chats for this alumnus in this session: drop their unsent thank-you too.
    if not exists (select 1 from matches x where x.alumni_id = a.id and x.session_id = s.id and x.status = 'approved' and x.id <> m.id) then
      delete from email_queue where kind = 'thanks' and to_email = al_email and session_id = s.id and sent_at is null;
    end if;
  end if;
  delete from matches where id = m.id;
end $$;

-- Thank-you rows carry no match_id (they are per alumnus), so deleting one match never drops them;
-- per-match reminders still cascade away with their match.

-- Audit rows for tables keyed by student_id (student_records) on DELETE.
create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor, tbl, row_id, action, diff)
  values (auth.uid(), tg_table_name,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(new) ->> 'student_id', to_jsonb(old) ->> 'id', to_jsonb(old) ->> 'student_id'),
          tg_op, case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------- email sender bookkeeping
alter table public.email_queue add column attempts int not null default 0;
create or replace function public.claim_due_emails(p_limit int default 50)
returns setof public.email_queue
language sql security definer set search_path = public as $$
  update email_queue set claimed_at = now(), attempts = attempts + 1
  where id in (
    select id from email_queue
    where sent_at is null and error is null and send_at <= now() and attempts < 8
      and (claimed_at is null or claimed_at < now() - interval '10 minutes')
    order by send_at limit p_limit
    for update skip locked)
  returning *
$$;

create or replace function public.queue_grade_reminders_for_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into email_queue (to_email, subject, body, kind, session_id, send_at)
  select new.email, 'Update CL and RL grades',
         format('Please update Committed and Respectful Learner grades before the %s coffee chat session.', s.label),
         'grades', s.id, greatest(now(), ((s.starts_on - 14)::timestamp + time '08:00') at time zone 'America/Monterrey')
  from sessions s where s.starts_on > (now() at time zone 'America/Monterrey')::date;
  return new;
end $$;

-- PCC retries failed emails from the Emails screen.
create or replace function public.retry_failed_emails() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_pcc() then raise exception 'PCC only'; end if;
  update email_queue set error = null, claimed_at = null, attempts = 0 where error is not null and sent_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- function permissions
-- Supabase gives EXECUTE to PUBLIC by default; only signed-in users may call the app's functions,
-- and the sender's claim function is for the service role only.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.approve_match(uuid, text), public.cancel_match(uuid), public.my_chats(),
  public.alumni_availability(), public.is_pcc(), public.my_role(), public.retry_failed_emails() to authenticated;
grant execute on function public.claim_due_emails(int) to service_role;
alter default privileges in schema public revoke execute on functions from public, anon;
