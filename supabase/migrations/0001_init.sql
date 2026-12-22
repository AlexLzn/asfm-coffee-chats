-- ASFM Alumni Coffee Chats: schema, row-level security, storage and server-side logic.
-- Run with `supabase db push`, or paste into the Supabase SQL editor.
--
-- Security model, in one paragraph:
-- Every table has RLS on. Roles come from the server, never the browser: a trigger on sign-up makes
-- a user PCC if their email is in pcc_staff, a student if it ends in @asfm.edu.mx, otherwise an alumnus
-- (who stays hidden from students until PCC approves them). Grades live in their own table that only
-- PCC can read. Parent emails and signed letters are readable only by the student who submitted them
-- and by PCC. Approving a match and queuing emails happens in a SECURITY DEFINER function that checks
-- the caller is PCC, so a tampered browser cannot approve anything or send mail.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- people
create table if not exists public.pcc_staff (
  email text primary key check (email = lower(email))
);
comment on table public.pcc_staff is 'Allowlist. Anyone signing in with one of these emails becomes PCC.';
-- RLS on with no write policy: only the SQL editor / service role can add staff. Without this,
-- anyone could insert their own email through the API and sign up as PCC.
alter table public.pcc_staff enable row level security;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null check (role in ('student', 'alumni', 'pcc')),
  grade int check (grade between 9 and 12),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e text := lower(new.email);
  r text;
begin
  if exists (select 1 from pcc_staff where email = e) then r := 'pcc';
  elsif e like '%@asfm.edu.mx' then r := 'student';
  else r := 'alumni';
  end if;
  insert into profiles (id, email, full_name, role)
  values (new.id, e, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), r);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.is_pcc() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'pcc' from profiles where id = auth.uid()), false)
$$;

create policy "PCC reads staff list" on public.pcc_staff for select to authenticated using (public.is_pcc());

-- Adding someone to pcc_staff after they already signed in promotes them right away.
create or replace function public.promote_pcc() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = 'pcc' where email = new.email;
  return new;
end $$;
create trigger pcc_staff_promote after insert on public.pcc_staff
  for each row execute function public.promote_pcc();

alter table public.profiles enable row level security;
create policy "read own profile, PCC reads all" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_pcc());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- Users may change only their name and grade, never their role or email.
revoke update on public.profiles from authenticated;
grant update (full_name, grade) on public.profiles to authenticated;

-- ---------------------------------------------------------------- sessions
create table public.sessions (
  id text primary key,
  label text not null,
  starts_on date not null,
  apply_open boolean not null default true
);
alter table public.sessions enable row level security;
create policy "everyone signed in reads sessions" on public.sessions for select to authenticated using (true);
create policy "PCC manages sessions" on public.sessions for all to authenticated
  using (public.is_pcc()) with check (public.is_pcc());

-- ---------------------------------------------------------------- alumni
create table public.alumni (
  id uuid primary key references public.profiles (id) on delete cascade,
  full_name text not null check (length(full_name) between 2 and 120),
  class_year int not null check (class_year between 1950 and 2100),
  job_title text not null check (length(job_title) <= 120),
  organization text not null check (length(organization) <= 120),
  major text check (length(major) <= 120),
  college text check (length(college) <= 120),
  college_country text check (length(college_country) <= 60),
  field text not null,
  topics int[] not null default '{}',
  bio text not null check (length(bio) <= 600),
  photo_url text check (photo_url is null or photo_url like 'https://%/storage/v1/object/public/alumni-photos/%'),
  photo_y int not null default 50 check (photo_y between 0 and 100),
  card_color text not null default 'graphite' check (card_color in ('graphite', 'ocean', 'forest', 'ember', 'plum', 'gold')),
  session_ids text[] not null default '{}',
  block_from int not null check (block_from between 0 and 7),
  block_to int not null check (block_to between 1 and 8),
  signature text not null,
  signed_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  check (block_to > block_from)
);

create or replace function public.alumni_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pcc() then
    if tg_op = 'INSERT' then new.status := 'pending';
    else new.status := old.status; new.id := old.id;
    end if;
    if lower(trim(new.signature)) <> lower(trim(new.full_name)) then
      raise exception 'Signature must match full name';
    end if;
  end if;
  return new;
end $$;
create trigger alumni_guard before insert or update on public.alumni
  for each row execute function public.alumni_guard();

alter table public.alumni enable row level security;
create policy "students see approved alumni; alumni see self; PCC sees all" on public.alumni for select to authenticated
  using (status = 'approved' or id = auth.uid() or public.is_pcc());
create policy "alumni create own profile" on public.alumni for insert to authenticated
  with check (id = auth.uid() and public.my_role() = 'alumni');
create policy "alumni edit own profile, PCC edits all" on public.alumni for update to authenticated
  using (id = auth.uid() or public.is_pcc()) with check (id = auth.uid() or public.is_pcc());

-- ---------------------------------------------------------------- grades (PCC only)
create table public.student_records (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  cl numeric(3, 2) check (cl between 0 and 4),
  rl numeric(3, 2) check (rl between 0 and 4),
  max_absences int check (max_absences >= 0),
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);
alter table public.student_records enable row level security;
create policy "PCC only" on public.student_records for all to authenticated
  using (public.is_pcc()) with check (public.is_pcc());

-- ---------------------------------------------------------------- applications
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  alumni_id uuid not null references public.alumni (id) on delete cascade,
  session_id text not null references public.sessions (id),
  window_from int not null check (window_from between 0 and 7),
  window_to int not null check (window_to between 1 and 8),
  questions text[] not null,
  appeal text check (length(appeal) <= 800),
  parent_email text not null check (parent_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  letter_path text not null,
  signature text not null,
  signed_at timestamptz not null default now(),
  consent_status text not null default 'pending' check (consent_status in ('pending', 'approved', 'rejected')),
  appeal_status text not null default 'none' check (appeal_status in ('none', 'pending', 'approved', 'rejected')),
  rubric jsonb,
  scored_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (window_to > window_from),
  unique (student_id, session_id)
);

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
  if split_part(new.letter_path, '/', 1) <> auth.uid()::text then raise exception 'Letter must be your own upload'; end if;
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
create trigger applications_guard before insert or update on public.applications
  for each row execute function public.applications_guard();

alter table public.applications enable row level security;
create policy "students read own, PCC reads all" on public.applications for select to authenticated
  using (student_id = auth.uid() or public.is_pcc());
create policy "students apply for themselves" on public.applications for insert to authenticated
  with check (student_id = auth.uid() and public.my_role() = 'student');
create policy "PCC updates applications" on public.applications for update to authenticated
  using (public.is_pcc()) with check (public.is_pcc());

-- ---------------------------------------------------------------- matches
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  session_id text not null references public.sessions (id),
  alumni_id uuid not null references public.alumni (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  backup_student_id uuid references public.profiles (id) on delete set null,
  block int not null check (block between 0 and 7),
  points numeric,
  breakdown jsonb,
  seed text,
  status text not null default 'proposed' check (status in ('proposed', 'approved')),
  meet_link text check (meet_link ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'),
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (session_id, alumni_id, block),
  unique (session_id, student_id)
);
alter table public.matches enable row level security;
create policy "PCC manages matches" on public.matches for all to authenticated
  using (public.is_pcc()) with check (public.is_pcc() and status = 'proposed');

create policy "students withdraw before approval" on public.applications for delete to authenticated
  using (student_id = auth.uid() and not exists (
    select 1 from public.matches m where m.application_id = applications.id and m.status = 'approved'));

-- ---------------------------------------------------------------- email queue
create table public.email_queue (
  id bigserial primary key,
  to_email text not null,
  subject text not null,
  body text not null,
  kind text not null,
  session_id text references public.sessions (id),
  match_id uuid references public.matches (id) on delete cascade,
  send_at timestamptz not null default now(),
  sent_at timestamptz,
  claimed_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
alter table public.email_queue enable row level security;
create policy "PCC reads the queue" on public.email_queue for select to authenticated using (public.is_pcc());
-- No insert policy: rows are only written by the functions below. The send-emails edge function
-- reads it with the service role.
create index email_queue_due on public.email_queue (send_at) where sent_at is null and error is null;

-- ---------------------------------------------------------------- audit log
create table public.audit_log (
  id bigserial primary key,
  actor uuid default auth.uid(),
  tbl text not null,
  row_id text not null,
  action text not null,
  diff jsonb,
  at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
create policy "PCC reads audit log" on public.audit_log for select to authenticated using (public.is_pcc());

create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (tbl, row_id, action, diff)
  values (tg_table_name, coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(new) ->> 'student_id'), (to_jsonb(old) ->> 'id')),
          tg_op, case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create trigger audit_records after insert or update or delete on public.student_records for each row execute function public.audit();
create trigger audit_apps after update or delete on public.applications for each row execute function public.audit();
create trigger audit_matches after update or delete on public.matches for each row execute function public.audit();
create trigger audit_alumni after update on public.alumni for each row execute function public.audit();

-- ---------------------------------------------------------------- functions the app calls
create or replace function public.block_label(b int) returns text language sql immutable as $$
  select (array['8:00','8:30','9:00','9:30','10:00','10:30','11:00','11:30','12:00'])[b + 1] || '–' ||
         (array['8:00','8:30','9:00','9:30','10:00','10:30','11:00','11:30','12:00'])[b + 2]
$$;

-- Slots taken and requests per alumnus and session. Counts only, no names.
create or replace function public.alumni_availability()
returns table (alumni_id uuid, session_id text, taken int, requests int)
language sql stable security definer set search_path = public as $$
  select a.id, s,
    (select count(*)::int from matches m where m.alumni_id = a.id and m.session_id = s and m.status = 'approved'),
    (select count(*)::int from applications p where p.alumni_id = a.id and p.session_id = s)
  from alumni a, unnest(a.session_ids) s
  where a.status = 'approved'
$$;

-- Approved chats for the signed-in student or alumnus.
create or replace function public.my_chats()
returns table (match_id uuid, session_id text, session_label text, starts_on date, block int, meet_link text,
               alumni_name text, student_name text, questions text[])
language sql stable security definer set search_path = public as $$
  select m.id, m.session_id, s.label, s.starts_on, m.block, m.meet_link, a.full_name, p.full_name, ap.questions
  from matches m
  join sessions s on s.id = m.session_id
  join alumni a on a.id = m.alumni_id
  join profiles p on p.id = m.student_id
  join applications ap on ap.id = m.application_id
  where m.status = 'approved' and (m.student_id = auth.uid() or m.alumni_id = auth.uid())
  order by s.starts_on, m.block
$$;

-- PCC approves a proposed match. Queues confirmations now, reminders the day before at 8:00,
-- and one thank-you per alumnus at 12:30 on the day. All times Monterrey.
create or replace function public.approve_match(p_match uuid, p_link text) returns void
language plpgsql security definer set search_path = public as $$
declare
  m matches; s sessions; a alumni; st profiles; ap applications;
  al_email text; info text; tz text := 'America/Monterrey';
begin
  if not public.is_pcc() then raise exception 'PCC only'; end if;
  select * into m from matches where id = p_match for update;
  if m.id is null then raise exception 'No such match'; end if;
  if m.status = 'approved' then raise exception 'Already approved'; end if;
  select * into s from sessions where id = m.session_id;
  select * into a from alumni where id = m.alumni_id;
  select email into al_email from profiles where id = a.id;
  select * into st from profiles where id = m.student_id;
  select * into ap from applications where id = m.application_id;

  update matches set status = 'approved', meet_link = p_link, approved_by = auth.uid(), approved_at = now()
  where id = p_match;

  info := format('%s, %s Monterrey time. Google Meet: %s', s.label, block_label(m.block), p_link);

  insert into email_queue (to_email, subject, body, kind, session_id, match_id, send_at) values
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
     'reminder-soon', s.id, m.id, (s.starts_on::timestamp + time '08:00' + make_interval(mins => 30 * m.block - 20)) at time zone tz),
    (al_email, format('Starting in 20 minutes: your chat with %s', st.full_name), 'In 20 minutes: ' || info,
     'reminder-soon', s.id, m.id, (s.starts_on::timestamp + time '08:00' + make_interval(mins => 30 * m.block - 20)) at time zone tz),
    (st.email, format('How did your chat with %s go?', a.full_name),
     format('Thanks for taking part in ASFM Coffee Chats. A short thank-you email to %s goes a long way, and the PCC office would love to hear what you learned.', a.full_name),
     'followup', s.id, m.id, (s.starts_on::timestamp + time '08:30' + make_interval(mins => 30 * m.block + 30)) at time zone tz);

  if not exists (select 1 from email_queue q where q.kind = 'thanks' and q.to_email = al_email and q.session_id = s.id) then
    insert into email_queue (to_email, subject, body, kind, session_id, match_id, send_at)
    values (al_email, 'Thank you from ASFM',
            'Thank you for talking with ASFM students today. Your time shaped their next steps.',
            'thanks', s.id, m.id, (s.starts_on::timestamp + time '12:30') at time zone tz);
  end if;
end $$;

-- Two weeks before each session, remind PCC staff to update CL/RL grades.
create or replace function public.queue_grade_reminder() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into email_queue (to_email, subject, body, kind, session_id, send_at)
  select email, 'Update CL and RL grades',
         format('Please update Committed and Respectful Learner grades before the %s coffee chat session.', new.label),
         'grades', new.id, ((new.starts_on - 14)::timestamp + time '08:00') at time zone 'America/Monterrey'
  from pcc_staff;
  return new;
end $$;
create trigger sessions_grade_reminder after insert on public.sessions
  for each row execute function public.queue_grade_reminder();

-- A counselor added later still gets grade reminders for sessions that haven't happened yet.
create or replace function public.queue_grade_reminders_for_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into email_queue (to_email, subject, body, kind, session_id, send_at)
  select new.email, 'Update CL and RL grades',
         format('Please update Committed and Respectful Learner grades before the %s coffee chat session.', s.label),
         'grades', s.id, greatest(now(), ((s.starts_on - 14)::timestamp + time '08:00') at time zone 'America/Monterrey')
  from sessions s where s.starts_on > current_date;
  return new;
end $$;
create trigger pcc_staff_grade_reminders after insert on public.pcc_staff
  for each row execute function public.queue_grade_reminders_for_staff();

-- The email sender claims due rows so two overlapping runs never send the same email twice.
create or replace function public.claim_due_emails(p_limit int default 50)
returns setof public.email_queue
language sql security definer set search_path = public as $$
  update email_queue set claimed_at = now()
  where id in (
    select id from email_queue
    where sent_at is null and error is null and send_at <= now()
      and (claimed_at is null or claimed_at < now() - interval '10 minutes')
    order by send_at limit p_limit
    for update skip locked)
  returning *
$$;
revoke execute on function public.claim_due_emails(int) from public, anon, authenticated;

revoke execute on function public.approve_match(uuid, text) from anon;
revoke execute on function public.my_chats() from anon;
revoke execute on function public.alumni_availability() from anon;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consent-letters', 'consent-letters', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('alumni-photos', 'alumni-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "students upload own letter" on storage.objects for insert to authenticated
  with check (bucket_id = 'consent-letters' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner and PCC read letters" on storage.objects for select to authenticated
  using (bucket_id = 'consent-letters' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_pcc()));
create policy "PCC deletes letters" on storage.objects for delete to authenticated
  using (bucket_id = 'consent-letters' and public.is_pcc());

create policy "alumni upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'alumni-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "alumni replace own photo" on storage.objects for update to authenticated
  using (bucket_id = 'alumni-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- seed
insert into public.sessions (id, label, starts_on) values
  ('2027-01', 'Jan 29', '2027-01-29'),
  ('2027-02', 'Feb 26', '2027-02-26'),
  ('2027-03', 'Mar 9', '2027-03-09'),
  ('2027-04', 'Apr 30', '2027-04-30'),
  ('2027-05', 'May 28', '2027-05-28')
on conflict do nothing;

-- Add the counselors who run the program (lowercase), BEFORE they first sign in:
-- insert into public.pcc_staff (email) values ('counselor.name@asfm.edu.mx');
