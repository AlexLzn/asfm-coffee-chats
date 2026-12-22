# Privacy: what the app stores and who can see it

Most students who use this app are minors. This page lists the personal data it keeps, where, who can see it, and how to delete it. It is not legal advice; have the school's data-protection lead review it before launch.

## Where the data is

- **Supabase** (project `cjblmfwwjgddcfojycjj`), hosted on Amazon Web Services in region **us-west-2 (Oregon, United States)**. The database and the uploaded files are here. The data leaves Mexico.
- **Google** handles sign-in. The app receives the person's name and email from Google, nothing else.
- **Resend** (United States) delivers the emails, so it sees each recipient's address and the email text.
- **GitHub Pages** only serves the website's code. No personal data is stored there.

## What is stored

| Data | Whose | Where |
|---|---|---|
| Name, email, role (student, alumni or PCC), grade level | Everyone who signs in | `profiles` table, plus Supabase's own sign-in records |
| CL and RL grades, highest unexcused absences in a class | Students | `student_records` table |
| Chosen alumnus and session, free times, 2–3 questions, appeal text, typed signature, parent or guardian email, letter approval, appeal decision, question score | Students | `applications` table |
| Signed parent liability letter (PDF or photo) | Students and parents | `consent-letters` storage bucket (private) |
| Name, class year, job, employer, college, major, country, field, topics, bio, availability, typed signature | Alumni | `alumni` table |
| Profile photo | Alumni | `alumni-photos` storage bucket (**public**) |
| Who was matched with whom, block, Meet link, backup student, priority breakdown, lottery seed | Students and alumni | `matches` table |
| Every email: recipient, subject and full text (names, date, Meet link, the student's questions) | Students, parents, alumni, PCC | `email_queue` table |
| A copy of every change to grades, applications, matches and alumni profiles, including deleted rows | All of the above | `audit_log` table |
| PCC staff emails | Counselors | `pcc_staff` table |

## Who can see what

The rules are enforced by the database itself (row-level security), not just by hiding screens. Someone who opens the browser's developer tools still only gets what the rules allow.

- **Students** see their own profile and requests (including the parent email and their own letter), the approved alumni, how many slots each alumnus has left (counts only, no names), and their confirmed chats. They cannot see grades, other students, or any letter but their own. A student can technically read the question score stored on their own request.
- **Alumni** see their own profile and the other approved alumni. For each approved chat they see the student's name and questions. They do not see the student's email, grades or parent details.
- **PCC staff** see everything: grades, requests, letters, matches, emails and the audit log. Letters open through links that expire after 2 minutes.
- **Parents** have no account. They only receive the confirmation email.
- **Any signed-in Google account** can see approved alumni profiles, because anyone can sign in as an alumnus.
- **Anyone with the link**, signed in or not, can open an alumni photo, because that bucket is public.
- **People with access to the Supabase dashboard** can see all data. Keep that list short.

## Retention

Suggested rule: every July, after the last session of the school year, delete the signed letters, the grades and that year's requests, matches and emails.

Note: past matches are what give a student the "+2 first chat" bonus. If you delete them, every student counts as a first-timer the next year.

### 1. Delete the signed letters

In Supabase, go to **Storage → consent-letters**. Each folder belongs to one student. Select all folders → **Delete**. To see how many old files there are first, run in **SQL Editor**:

```sql
select count(*) from storage.objects
where bucket_id = 'consent-letters' and created_at < '2027-07-01';
```

You can also try deleting them with SQL:

```sql
delete from storage.objects
where bucket_id = 'consent-letters' and created_at < '2027-07-01';
```

Supabase may refuse this ("Direct deletion from storage tables is not allowed"). Even when it works, it may leave the file itself in storage. Check in **Storage → consent-letters** that the folders are gone, and use the dashboard if they are not.

### 2. Delete grades, requests, matches and emails

In **SQL Editor**, change the date to the first day after the school year, then run:

```sql
begin;

-- Grades for everyone (they are re-imported each year)
delete from public.student_records;

-- Requests for past sessions. Their matches and the emails linked to those matches go with them.
delete from public.applications
where session_id in (select id from public.sessions where starts_on < '2027-07-01');

-- Remaining emails for past sessions (grade reminders) and old test emails
delete from public.email_queue
where session_id in (select id from public.sessions where starts_on < '2027-07-01')
   or (session_id is null and created_at < '2027-07-01');

-- The audit log keeps copies of deleted rows, so clear those too
delete from public.audit_log
where tbl in ('student_records', 'applications', 'matches');

commit;
```

### 3. Graduates and people who ask to be deleted

To remove a person completely, go to **Authentication → Users**, find their email → **Delete user**. This also deletes their profile, grades, requests and matches (and an alumnus's profile). It does not delete files: remove their folder in **Storage → consent-letters** (or **alumni-photos**) as well. Run the `audit_log` delete above to clear the copies. Deleting a counselor's account can fail if they entered grades, scored requests or approved matches; remove them from **Settings → PCC staff** instead.

## Law and school policy

- Mexico's data-protection law for private organizations (LFPDPPP) and ASFM's own policies apply.
- The school should publish a privacy notice (aviso de privacidad) for this program. It should say what is collected, why, how long it is kept, that it is stored with providers in the United States (Supabase, Resend, Google), and how families can ask to see, correct or delete it.
- Get parent or guardian consent for each minor before they use the app. The liability letter covers the chat itself; check with the data-protection lead whether it also covers the data, or add a consent line for that.

## The demo

Without Supabase keys the app runs as a demo that stores everything in the browser and has no sign-in or protection. Never enter real students' or minors' data in the demo.
