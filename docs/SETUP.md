# Setup: the remaining one-time steps

This is for the person putting ASFM Coffee Chats live. It takes about an hour, most of it waiting for school IT. Do the steps in order.

## Already done

You do not need to repeat any of this. It is already in place in the Supabase project `cjblmfwwjgddcfojycjj` (region us-west-2):

- The database tables and the row-level security rules that decide who can see what (migrations `0001_init.sql`, `0002_staff_admin.sql` and `0003_hardening.sql`).
- Site URL and Redirect URLs point at `https://alexlzn.github.io/asfm-coffee-chats/` (step 2 is done).
- Resend is connected (step 4): the send-only key is in Supabase's function secrets and SMTP settings, `MAIL_FROM` is `coffeechats@mail.asfm.edu.mx`, and the domain is registered in Resend. **Waiting on school IT** to add the DNS records in `docs/IT-DNS.md`.
- Sign-in is Google or an email code (step 3), with the 6-digit code email. Phone, anonymous and password sign-in are off.
- Two file storage buckets: `consent-letters` (private, for the signed parent letters) and `alumni-photos` (public, for alumni profile photos).
- The five sessions: Jan 29, Feb 26, Mar 9, Apr 30 and May 28, 2027.
- The email sender (`send-emails`), with its `CRON_SECRET`, and a scheduled job (`send-coffee-emails`) that runs it every minute. Until step 4 is done it answers "RESEND_API_KEY not set" and leaves every email waiting in the queue. Nothing is lost.

## Before you start

You need:

- The site's address on GitHub Pages. In this guide it is written as `<your GitHub Pages address>`, for example `https://USERNAME.github.io/REPO/`. Ask whoever set up the GitHub repository.
- Access to the Supabase dashboard for the project (supabase.com → sign in → project `cjblmfwwjgddcfojycjj`).
- A Google account to own the sign-in setup. Use a school account that will still exist next year, not a student's or a personal one.
- A contact in school IT, for steps 1 and 4.

## 1. Google sign-in

Everyone signs in with Google. Create a Google "OAuth client" so Supabase can do that.

1. Go to console.cloud.google.com and sign in. At the top, click the project picker → **New project**. Name it `ASFM Coffee Chats` → **Create**, then make sure it is selected.
2. Go to **APIs & Services → OAuth consent screen**. (Newer versions of the console call this **Google Auth Platform**, with the pages **Branding**, **Audience** and **Clients**.)
   1. User type (or **Audience**): **External**. Do not pick Internal: alumni sign in with personal Gmail accounts, and Internal would only let `@asfm.edu.mx` accounts in.
   2. App name: `ASFM Coffee Chats`. User support email: the PCC office address. Developer contact email: the same.
   3. Save. You do not need to add any scopes; the default ones (email, profile, openid) are enough.
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   1. Application type: **Web application**. Name: `ASFM Coffee Chats`.
   2. **Authorized JavaScript origins → Add URI**: the GitHub Pages origin, which is the address without the path, for example `https://USERNAME.github.io`.
   3. **Authorized redirect URIs → Add URI**: `https://cjblmfwwjgddcfojycjj.supabase.co/auth/v1/callback`
   4. Click **Create**. Copy the **Client ID** and the **Client secret**. Keep the secret private.
4. Publish the consent screen. While it says **Testing**, only the people listed under "Test users" can sign in, and everyone else gets an error. Go to **OAuth consent screen** (or **Audience**) → **Publish app** → **Confirm**. The status changes to **In production**. Google does not need to review or verify the app, because it only asks for name and email.
5. In Supabase, go to **Authentication → Sign In / Providers → Google**.
   1. Turn on **Enable Sign in with Google**.
   2. Paste the **Client ID** and **Client Secret** from step 3.4.
   3. Click **Save**.
6. Ask school IT about third-party app access. If ASFM's Google Workspace admin restricts third-party apps (Google Workspace for Education blocks them for students under 18 by default), students will be refused at sign-in. IT must allow this client ID: Google Admin console → **Security → Access and data control → API controls → Manage third-party app access → Add app → OAuth App Name Or Client ID**, paste the Client ID, choose it, and set it to **Trusted** for the student organizational units. Alumni using personal Gmail are not affected.

## 2. Tell Supabase the site's address

After sign-in, Google and Supabase send people back to the site. Supabase only sends them to addresses it knows.

1. In Supabase, go to **Authentication → URL Configuration**.
2. **Site URL**: `<your GitHub Pages address>`, for example `https://USERNAME.github.io/REPO/`. Click **Save**.
3. Under **Redirect URLs**, click **Add URL** and add the same address, for example `https://USERNAME.github.io/REPO/`. Add it a second time with `**` on the end (`https://USERNAME.github.io/REPO/**`) so links with extra characters also work. Save.

## 3. Email-code sign-in (already on)

People can sign in with Google **or** by typing their email and getting a sign-in email. There are no passwords: the database wipes any password on new accounts, and `0004_email_code_signin.sql` makes people who sign in by email type their full name once before they can register or apply.

Until step 4 (Resend) is done, Supabase's built-in mailer only sends to people on your Supabase team, and only a couple of emails an hour. So only you can test email sign-in until then. Everyone else should use Google.

After step 4, switch the sign-in email to show a 6-digit code (it works even when school mail scanners open links first): in Supabase, **Authentication → Emails**, set the **Magic link** and **Confirm signup** templates to the subjects and HTML in `supabase/auth-email-templates.json`. Or ask Claude to apply them.

## 4a. Email now, from a Gmail account (until the school domain is verified)

Resend only delivers to your own address until school IT adds the DNS records in `docs/IT-DNS.md`. To send to everyone today, use a Gmail account. The app switches to it by itself as soon as `SMTP_PASS` is set.

1. Create a Gmail account for the program, e.g. `asfm.coffeechats@gmail.com`.
2. Turn on 2-Step Verification for it: [myaccount.google.com/security](https://myaccount.google.com/security).
3. Create an app password: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords). Name it `Supabase` and copy the 16 letters (no spaces).
4. Supabase → **Edge Functions → Secrets**, add:
   - `SMTP_USER` = the Gmail address
   - `SMTP_PASS` = the app password
   - `MAIL_FROM` = `ASFM Coffee Chats <the Gmail address>` (replace the existing value)
5. Supabase → **Authentication → Emails → SMTP Settings** (for sign-in codes): sender email = the Gmail address, sender name `ASFM Coffee Chats`, host `smtp.gmail.com`, port `465`, username = the Gmail address, password = the app password. Save.

Gmail sends up to about 500 emails a day. If it hits that, emails wait and go out the next day; nothing is lost.

**Switching to the school domain later:** once Resend shows `mail.asfm.edu.mx` as **Verified**, set the secret `MAIL_PROVIDER` = `resend` and `MAIL_FROM` = `ASFM Coffee Chats <coffeechats@mail.asfm.edu.mx>`, and point the SMTP settings back at Resend (4c). Or ask Claude to do it.

## 4. Email through Resend (the long-term setup)

The app sends its emails through Resend (resend.com).

### 4a. Test first

1. Create an account at resend.com with the email address that will run the program.
2. In Resend, go to **API Keys → Create API Key**. Name: `ASFM Coffee Chats`. Permission: **Sending access**. Click **Add** and copy the key (it starts with `re_`). Resend shows it only once.
3. In Supabase, go to **Edge Functions → Secrets** and add two secrets (**Add new secret**, then **Save**):
   - `RESEND_API_KEY` = the key from step 2.
   - `MAIL_FROM` = `ASFM Coffee Chats <onboarding@resend.dev>`
4. Emails start going out within a minute or two. There is nothing to redeploy.

While you are on `onboarding@resend.dev`, Resend only delivers to the email address you signed up with. Any email to anyone else is refused, shows under **Emails → Failed** in the app, and is not retried. So do not approve real matches until 4b is done.

### 4b. Send from the school's domain

1. In Resend, go to **Domains → Add Domain**. Enter `mail.asfm.edu.mx` (a subdomain is safest, because it does not touch the school's existing email setup) or `asfm.edu.mx`. Click **Add**.
2. Resend shows a list of DNS records: TXT records for SPF and DKIM, and an MX record. Send the whole list to school IT and ask them to add the records exactly as shown.
3. When IT says they are done, click **Verify DNS Records** in Resend. It can take from a few minutes to a day. Wait until the domain says **Verified**.
4. In Supabase → **Edge Functions → Secrets**, change `MAIL_FROM` to `ASFM Coffee Chats <coffeechats@mail.asfm.edu.mx>` (use whichever domain you verified). Save. If `MAIL_FROM` is ever deleted, the app falls back to `coffeechats@asfm.edu.mx`, which only works if `asfm.edu.mx` itself is verified.

### 4c. Send sign-in emails through Resend too

Supabase's own mailer won't deliver sign-in emails to anyone outside your Supabase team. Point it at Resend:

1. In Supabase, go to **Authentication → Emails → SMTP Settings** and turn on **Enable Custom SMTP**.
2. Sender email: the address you verified in 4b (for example `coffeechats@mail.asfm.edu.mx`). Sender name: `ASFM Coffee Chats`.
3. Host `smtp.resend.com`, port `465`, username `resend`, password: your Resend API key. Save.
4. In **Authentication → Rate Limits**, raise **Emails sent per hour** to about 100.
5. Set the code-style templates from `supabase/auth-email-templates.json` (step 3).

## 5. Add the first PCC counselor

People become PCC counselors only by being on the staff list. The first one has to be added by hand. After that, counselors add each other in the app.

1. In Supabase, go to **SQL Editor → New query**.
2. Paste this, with the counselor's school email in lowercase, and click **Run**:
   ```sql
   insert into public.pcc_staff (email) values ('name@asfm.edu.mx');
   ```
3. That person now has PCC access. If they had already signed in (and were treated as a student), they are switched to PCC straight away. They also get the "Update CL and RL grades" reminders for the upcoming sessions.
4. From now on, counselors add or remove each other in the app: **Settings → PCC staff → Add staff**.

## 6. Check it works

1. Open `<your GitHub Pages address>` in a private browser window. You should go straight to Google's sign-in.
2. Sign in with the counselor account from step 5. You should see the **PCC desk**, and the bar at the bottom should include **Alumni review**, **Emails** and **Settings**.
3. In another private window, sign in with a student's `@asfm.edu.mx` account (with permission). You should see **Find alumni** and **My requests**. If Google refuses the sign-in, go back to step 1.6.
4. In another private window, sign in with a personal Gmail account. You should see **My profile** with the alumni registration form. Fill it in, then check it appears for the counselor under **Alumni review → Waiting for review**.
5. Send a test email. In Supabase → **SQL Editor**, run this with your own address:
   ```sql
   insert into public.email_queue (to_email, subject, body, kind)
   values ('you@asfm.edu.mx', 'Coffee Chats test', 'If you can read this, email works.', 'test');
   ```
   Within a minute or two it should arrive, and show under **Emails → Sent** in the app. If it shows under **Failed**, the red text explains why (most often: the domain is not verified yet, or you are still on `onboarding@resend.dev` and sent to an address that is not yours).
6. In Supabase → **Edge Functions → send-emails → Logs**, recent runs should no longer say "RESEND_API_KEY not set".
7. In Supabase → **Authentication → Sign In / Providers**, check that **Email** is off and **Google** is on.

Then read `PCC-GUIDE.md` (running a session) and `PRIVACY.md` (what data is kept and for how long).
