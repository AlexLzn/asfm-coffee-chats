-- PCC can manage the counselor list and sessions from the app's Settings screen.
-- Removing someone from pcc_staff takes their PCC access away immediately.

create policy "PCC adds staff" on public.pcc_staff for insert to authenticated
  with check (public.is_pcc() and email = lower(trim(email)) and email like '%_@_%._%');
create policy "PCC removes staff" on public.pcc_staff for delete to authenticated
  using (public.is_pcc() and email <> (select p.email from public.profiles p where p.id = auth.uid()));

create or replace function public.demote_pcc() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles
  set role = case when email like '%@asfm.edu.mx' then 'student' else 'alumni' end
  where email = old.email and role = 'pcc';
  delete from email_queue where kind = 'grades' and to_email = old.email and sent_at is null;
  return old;
end $$;
create trigger pcc_staff_demote after delete on public.pcc_staff
  for each row execute function public.demote_pcc();

-- Session ids are 'YYYY-MM'-style keys chosen by the app; labels like 'Jan 29'.
alter table public.sessions add constraint sessions_id_format check (id ~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$');
alter table public.sessions add constraint sessions_label_len check (length(label) between 1 and 40);
