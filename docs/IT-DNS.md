# DNS records for ASFM Coffee Chats email (for school IT)

ASFM Coffee Chats is the PCC office's student–alumni coffee chat app. It sends its emails (sign-in codes, match confirmations to students, parents and alumni, reminders) through [Resend](https://resend.com) from **coffeechats@mail.asfm.edu.mx**.

It uses the subdomain **mail.asfm.edu.mx** only. Nothing below touches `asfm.edu.mx` itself, its MX records, or the school's Google Workspace email.

## Please add these records to the `asfm.edu.mx` DNS zone

| Type | Name (host) | Value |
| --- | --- | --- |
| TXT | `resend._domainkey.mail.asfm.edu.mx` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCwzOxa4UovYDKBPov/WEsFdJvYImUWYY+tKQcjo3tQJxET5m+fOQtXwli3c0MenzfpMDSsW+91xOcr++/4ZSG5gJ6g9/Me+CxoWpye5xhkKtSrmRj55MoqLW++9QQxcJR9A6MDj5QxsRTRK1/fLVnhD7aiOAy8IsgTIUOvwHJjHwIDAQAB` |
| MX | `send.mail.asfm.edu.mx` | `10 feedback-smtp.us-east-1.amazonses.com` |
| TXT | `send.mail.asfm.edu.mx` | `v=spf1 include:amazonses.com ~all` |
| CNAME | `rsend.mail.asfm.edu.mx` | `send.forge.rmta.net` |

- In many DNS panels the host is entered without the zone, e.g. `resend._domainkey.mail` instead of `resend._domainkey.mail.asfm.edu.mx`.
- TTL: the default (e.g. 3600) is fine.
- The DKIM value is one long string: paste it exactly, with no spaces or line breaks.

## What each one does
- **DKIM (TXT `resend._domainkey.mail`)**: signs the emails so Gmail and Outlook trust they came from the school.
- **SPF (MX + TXT `send.mail`)**: lets Resend's servers send for `mail.asfm.edu.mx` and receive its bounce notices.
- **CNAME `rsend.mail`**: used by Resend for bounce and delivery tracking on this subdomain.

## Optional but recommended
A DMARC record for the subdomain, if the school doesn't already have one for `asfm.edu.mx`:

| Type | Name | Value |
| --- | --- | --- |
| TXT | `_dmarc.mail.asfm.edu.mx` | `v=DMARC1; p=none; rua=mailto:<an IT mailbox>` |

## Also: allow the app's Google sign-in for students
If students sign in with their school Google accounts: Admin console → Security → API controls → App access control → mark the **ASFM Coffee Chats** OAuth client as **Trusted**, so students under 18 aren't blocked.

When the records are in, tell the PCC office; the domain is checked in Resend and email starts flowing on its own.
