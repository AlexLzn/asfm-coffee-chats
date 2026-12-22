# ASFM Alumni Coffee Chats

Students browse alumni and request a 15-minute chat. Alumni register their availability. The PCC office checks grades and parent letters, scores questions, matches students and approves Google Meet links. Emails go out automatically.

React + Vite on the front, Supabase (Postgres, Auth, Storage, Edge Functions) on the back.

## Run the demo (no backend)

```bash
npm install
npm run dev
```

With no Supabase keys the app runs in **demo mode**: data lives in your browser's localStorage, there is no login screen, and a "Viewing as" menu in the top bar switches between two students, an approved alumna, an alumnus who has not registered yet, and a PCC counselor. **Reset demo** in the bar at the top puts the sample data back. **Never enter real student data in demo mode.**

## What changed from the original prototype

| Concern | Before | Now |
|---|---|---|
| Sign-in | None | Google sign-in through Supabase Auth (live mode). Role is set **by the database**: emails in `pcc_staff` → PCC, `@asfm.edu.mx` → student, anything else → alumnus. No login screen in the demo, by request. |
| PCC sections | Hidden behind a passcode written on the page (`pcc2027`) | PCC screens are only rendered for PCC users, and every PCC table is locked by row-level security, so a regular user gets nothing even with dev tools. |
| Filters | Field only | Search, field, college, college country, major, session. |
| Storage | `localStorage` in each browser | Postgres with RLS. Letters in a private storage bucket, opened through 2-minute signed links. |
| Student data | Grades typed by the student, everything visible to anyone with the file | Grades are entered by PCC (one by one or pasted from an SIS export) in a PCC-only table. Parent emails and letters visible only to the student and PCC. Audit log on every grade, consent and match change. |
| Ranking | Question word count (+3 per `?`) | Counselor rubric 0–3 on *specific to this alumnus*, *shows research*, *clear purpose*; +2 for students who never had a chat; +1 for seniors; ties by a seeded lottery that can be re-run to audit. Matching is blocked until every eligible applicant is scored. Unit tests in `src/lib/matching.test.js`. |
| Meet links | Random strings like `meet.google.com/abc-defg-hij` that **are not real meetings** | PCC pastes the link from the school's Calendar event; it's validated, then saved and emailed. |
| Alumni | Anyone could register and instantly appear to students | Alumni stay hidden until PCC approves them (Alumni review screen). |
| Student form | One long page | 5 steps: When → Questions → Code of conduct → Parent consent → Review. Name and email come from the account. |
| UI | Tabs | Cleaner layout, alumni cards and React Bits **Dock** navigation (role-aware). |

## Go live

The live Supabase project is already set up (database, security rules, storage, sessions, email sender and its every-minute schedule). The remaining one-time steps are in the docs:

- [`docs/SETUP.md`](docs/SETUP.md): Google sign-in, site address, turning off password sign-ups, email through Resend, the first PCC counselor, and a check list.
- [`docs/PCC-GUIDE.md`](docs/PCC-GUIDE.md): how a counselor runs a session from requests to approved matches.
- [`docs/PRIVACY.md`](docs/PRIVACY.md): what personal data is stored, who can see it, and how to delete it.

The site is hosted on GitHub Pages. `npm run build:live` builds it with the keys in `.env.live` (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; the anon key is public by design, row-level security protects the data). Never put the service-role key in the front end.

## Before real students use it

- Have the school's data-protection lead review it: these are minors' grades and parents' data (Mexico's LFPDPPP applies). See `docs/PRIVACY.md` for a retention rule and the SQL to apply it.
- There is no sign-in screen of our own: a signed-out visitor is sent straight to Google. Consider adding one before launch.
- Decide whether non-PCC ASFM staff need a role; today any `@asfm.edu.mx` account that isn't in `pcc_staff` is treated as a student.
- Real Meet links: one Calendar event per alumnus per session, owned by the PCC account, so the school controls admission. Automating that needs the Google Calendar API with a Workspace service account.

## Files

- `src/lib/matching.js`: ranking and assignment (pure, tested: `npm test`)
- `src/lib/api/supabase.js` / `demo.js`: same interface, real backend vs. demo
- `src/views/*`: screens. `PccDesk.jsx` is grades, letters, appeals, scoring, matching and approval.
- `src/components/Dock.jsx`, `src/components/reactbits/`: React Bits components
- `supabase/migrations/0001_init.sql`: schema, RLS, storage policies, `approve_match`, email queue
- `supabase/migrations/0002_staff_admin.sql`: lets PCC manage staff from the Settings screen
- `supabase/migrations/0004_email_code_signin.sql`: sign in by email code as well as Google, no passwords, a one-time name step
- `supabase/migrations/0003_hardening.sql`: Google-only sign-up, locked names and grade levels, re-review after alumni edits, locked approved matches, `cancel_match`, safer email sending
- `supabase/functions/send-emails`: sends due emails (run every minute by pg_cron)
- `docs/`: setup, counselor guide, privacy
