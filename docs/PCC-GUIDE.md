# PCC guide: running a coffee chat session

For PCC counselors. It follows one session from start to finish.

## Signing in

Open the site and sign in with your `@asfm.edu.mx` Google account. You only get the PCC screens if your email is on the PCC staff list (see Settings below). The bar at the bottom of the screen has:

- **PCC desk**: grades, parent letters, appeals, question scores, matching and approval.
- **Progress**: numbers per session and the list of matched pairs.
- **Alumni review**: new alumni waiting for approval. A number on the icon shows how many are waiting.
- **Emails**: every email the app has scheduled, sent or failed to send.
- **Settings**: sessions and PCC staff.
- **Student view**: the alumni page as students see it.

All times in the app and in the emails are Monterrey time. Each session day has eight 30-minute blocks: A 8:00, B 8:30, C 9:00, D 9:30, E 10:00, F 10:30, G 11:00, H 11:30 (the last one ends at 12:00).

## Settings

### Sessions

1. Go to **Settings → Sessions**.
2. To add a session: pick the date under **New session** → **Add session**. The date must be in the future. Every PCC staff member gets an "Update CL and RL grades" email at 8:00 two weeks before it.
3. To stop new requests for a session: **Close requests**. Requests already sent, matching and approval keep working. **Reopen requests** undoes it.

### PCC staff

1. Go to **Settings → PCC staff**.
2. To add a counselor: type their school Google email under **Add staff** → **Give PCC access**. They get PCC access the next time they open the site, and grade reminders for the upcoming sessions.
3. To remove someone: **Remove**, then **Click again to remove**. Their PCC access ends straight away. You cannot remove yourself.

## Alumni review

Anyone with a Google account can register as an alumnus, so nobody is shown to students until a counselor approves them.

1. Go to **Alumni review**. New registrations are under **Waiting for review**.
2. Check the name, class year, job, college and bio against the school's alumni records.
3. Click **Approve** to make them visible to students, or **Reject**.
4. Under **Live** you can **Hide** an approved alumnus later. Under **Rejected** you can still **Approve**.

## Running a session

### 1. Students send requests

While a session is open, students pick an alumnus and fill in five steps: when they are free, 2 or 3 questions, the code of conduct (signed by typing their name), parent consent (parent email plus the signed liability letter as a PDF or photo) and a final review. A student can send one request per session and can withdraw it until it is approved.

You may want to close requests (Settings) a few days before you start matching, so the list stops changing.

### 2. Enter grades

Two weeks before the session, at 8:00, every PCC staff member gets an email reminder. The PCC desk also shows the date ("Update Committed and Respectful Learner grades by ...").

1. Go to **PCC desk** and pick the session at the top.
2. Open **Import grades from a spreadsheet**.
3. Paste one row per student: `email, CL, RL, absences`. Commas, tabs or semicolons all work, so you can paste straight from a spreadsheet. "Absences" is the student's highest number of unexcused absences in any one class. Example:
   ```
   creyes@asfm.edu.mx, 3.7, 3.9, 2
   vmontes@asfm.edu.mx, 3.9, 3.9, 0
   ```
4. Click **Import**. The message says how many students were updated and how many emails were not found. An email is only found if that student has signed in to the site at least once, so students who have not applied are skipped. That is expected.
5. You can also type or fix one student's grades on their card under **Grades (PCC only)** → **Save grades**.

### 3. Review each applicant

On the PCC desk, under **Applicants**, there is one card per request. The filter **Needs action** shows only cards that still need something. Each card has four parts.

**Grades.** Shows **Meets criteria**, **Below criteria** or **Not entered**.

**Parent letter.**
1. Click **View signed letter**. The letter opens in a window. Check both parent signatures and the witness line.
2. Click **Approve** or **Reject**. The link to the file only works for 2 minutes; click **View signed letter** again if it expires.
3. **Undo** puts it back to pending.
4. A student whose letter is rejected sees "Letter rejected: contact PCC". They cannot replace the file. Ask them to withdraw the request and send a new one with a corrected letter (the session must be open).

**Appeal.** Students who think they may fall short of the criteria can write why they are still a good fit. Enter the grades first: **Approve** and **Reject** only appear when the grades are below the criteria. If the grades are fine, the appeal is not needed.

**Question score.** Read the questions at the bottom of the card and give 0 to 3 for each:

| Criterion | What earns points |
|---|---|
| Specific to this alumnus | The question could only be asked of this person: their path, college, job. |
| Shows research | It refers to something real about the alumnus or their field. |
| Clear purpose | You can tell what the student wants to decide or learn. |

The total is out of 9. Length does not earn points. Set all three; choosing one sets the others to 0 until you change them. The card also shows the student's **Priority** (see below).

### Who is eligible

A student can be matched only if both are true:

1. The parent letter is **approved**.
2. Either their grades meet the criteria (CL 3.8 or higher, RL 3.8 or higher, and 2 or fewer unexcused absences in each class), or their grades are entered and their **appeal is approved**.

An eligible card shows **Ready to match** (or **Ready to match (appeal)**).

### 4. Match students

1. Score every eligible student first. Until you do, **Match students** stays greyed out and a note lists who still needs a score.
2. Click **Match students**. The app proposes one student per block for each alumnus.

How it decides:

- **Priority** = question score (0–9) + 2 if the student has never had a coffee chat + 1 if the student is in grade 12.
- For each alumnus and each block they are free, the app picks the eligible student with the highest priority who asked for that alumnus and is free in that block. Each student gets at most one chat per session.
- Ties are broken by a lottery, never by who applied first or who wrote more. The lottery uses a code (the "seed") shown under the matches. Running the matching again with the same seed and the same data gives the same result, so any result can be checked later.
- The next student in line for that block is shown as **Backup**. The app does not swap in the backup by itself; if the matched student cannot go, contact the backup before you approve.
- You can click **Match students** again (for example after approving a late letter). Proposed matches are replaced with a new draw. **Approved matches are kept.**

### 5. Add the Meet link and approve

1. In the school's Google Calendar (PCC account), create one event per alumnus for the session day and copy its Google Meet link. The school owns the meeting, so it controls who gets in.
2. On each proposed match, paste the link. It must look like `https://meet.google.com/abc-defg-hij`; **Approve & email** stays greyed out until it does. Use the same link for all of one alumnus's blocks that day.
3. Click **Approve & email**. The match shows **Approved · emails queued**. An approved match cannot be undone in the app, and the student can no longer withdraw.

### Emails the app sends

Nothing is emailed to students, parents or alumni until you approve a match. Then:

| When | Who | What |
|---|---|---|
| Right away | Student, parent, alumnus | Confirmation with date, time and Meet link. The alumnus also gets the student's questions. |
| Day before, 8:00 | Student and alumnus | Reminder |
| 20 minutes before the block | Student and alumnus | "Starting in 20 minutes" |
| 30 minutes after the block ends | Student | Follow-up: how did it go, send a thank-you |
| Session day, 12:30 | Each alumnus, once per session | Thank-you from ASFM |
| 14 days before each session, 8:00 | Every PCC staff member | Update CL and RL grades |

If you approve late, any email whose time has already passed goes out within a minute.

### 6. Check Emails and Progress

1. **Emails** has three tabs: **Scheduled** (waiting for their time), **Sent** and **Failed**. Each email shows who it is to, when, and the full text. A failed email shows the reason in red. Failed emails are not retried; ask your technical contact to fix the cause and resend.
2. **Progress** shows, per session: applicants, letters approved, matched, approved, reminders sent and thank-yous sent. Below it, **Matched pairs** lists every pair with block, backup, Meet link and status. Use the menu at the top right to pick one session.

## Quick checklist per session

1. Settings: session exists and is open.
2. Alumni review: nobody waiting.
3. Two weeks before: import grades.
4. PCC desk: approve or reject letters, decide appeals, score every eligible request.
5. Settings: close requests.
6. PCC desk: Match students, check backups.
7. Paste Meet links, Approve & email.
8. Emails: nothing under Failed.
