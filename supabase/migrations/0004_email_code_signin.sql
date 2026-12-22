-- Sign in with Google OR a 6-digit code sent to your email. No passwords.
-- A code proves the person can read that inbox, so a school address is as trustworthy as with Google.

alter table public.profiles add column name_confirmed boolean not null default true;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e text := lower(new.email);
  p text := coalesce(new.raw_app_meta_data ->> 'provider', '');
  n text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  r text;
begin
  if p not in ('google', 'email') then raise exception 'Sign in with Google or an email code'; end if;
  if e is null or e = '' then raise exception 'An email address is required'; end if;
  if exists (select 1 from pcc_staff where email = e) then r := 'pcc';
  elsif e like '%@asfm.edu.mx' then r := 'student';
  else r := 'alumni';
  end if;
  -- Google gives us a real name. Email sign-ins don't, so the person types theirs once.
  insert into profiles (id, email, full_name, role, name_confirmed)
  values (new.id, e, left(case when p = 'google' and length(n) >= 2 then n else split_part(e, '@', 1) end, 100), r,
          p = 'google' and length(n) >= 2);
  return new;
end $$;

-- Email sign-ins are code-only. Supabase gives code sign-ups a random password, and its signup
-- endpoint lets anyone pick a password for any address (to use once the real owner confirms).
-- Wiping the password on creation means a password can never sign anyone in.
create or replace function public.strip_password() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email' then new.encrypted_password := ''; end if;
  return new;
end $$;
revoke execute on function public.strip_password() from public, anon, authenticated;
drop trigger if exists strip_password on auth.users;
create trigger strip_password before insert on auth.users for each row execute function public.strip_password();

-- Set your name once, right after your first email sign-in. After that only PCC can change it,
-- so signatures and the names in parent emails stay trustworthy.
create or replace function public.set_my_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := regexp_replace(trim(p_name), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if length(n) < 3 or length(n) > 80 or n !~ ' ' then raise exception 'Type your first and last name'; end if;
  if n ~ '[<>/\\:@]|https?|www\.' then raise exception 'Use letters only in your name'; end if;
  update profiles set full_name = n, name_confirmed = true where id = auth.uid() and not name_confirmed;
  if not found then raise exception 'Your name is already set. Ask the PCC office to change it.'; end if;
end $$;
revoke execute on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;

-- Nobody can use the app until their name is set (Google users already have one).
create or replace function public.name_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select name_confirmed from profiles where id = auth.uid()), false)
$$;
revoke execute on function public.name_ok() from public, anon;
grant execute on function public.name_ok() to authenticated;

create or replace function public.require_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_pcc() and not public.name_ok() then
    raise exception 'Add your name first';
  end if;
  return new;
end $$;
create trigger alumni_require_name before insert on public.alumni for each row execute function public.require_name();
create trigger applications_require_name before insert on public.applications for each row execute function public.require_name();
