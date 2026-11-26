# Security review (final milestone, 23 Nov 2026)

Scope: the Express API, the React client, the seed/admin scripts and the Render + Atlas deployment guide. Reference: OWASP Top 10 (2021) and the OWASP ASVS level 1 checklist, adapted to a student project.

## How it was checked
- Read every route file and checked that each endpoint has `requireAuth`, the right `requireRole`, input validation, and a resource-scope check (`accessService.js` / TeachingAssignment).
- Ran the automated permission tests (`server/tests/permissions.test.js`, `admin.test.js`, `m9.test.js` and others): **193 server tests pass**, run 3 times in a row with no flaky failures (200 after the attendance-history feature was added, including its own permission tests: teacher → 403, signed out → 401, unknown query parameters → 400, and no other student's id in the response).
- Live smoke test on the production build with seeded demo data: student → admin API = **403**, admin → teacher API = **403**, report card returns `application/pdf` only to the right user.
- `npm audit` (all dependencies, including dev): **0 known vulnerabilities**.
- Searched every Git-tracked file for secrets (API keys, Atlas connection strings with passwords, private keys): **none found** (only the `PASSWORD` placeholder in `docs/deployment.md`). `server/.env` is git-ignored.
- Checked the response headers in production (helmet): CSP, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, HSTS, `Referrer-Policy`.

## Controls in place (verified)

| OWASP area | Control |
|---|---|
| A01 Broken access control | Server-side role checks on every route; teachers limited to their own class + subject (TeachingAssignment); students to their own records (id from the session, never from the URL); admin limited to student accounts. Hidden menu items are not relied on. Tested with "change the id in the URL" cases. |
| A02 Cryptographic failures | bcrypt (cost 12) password hashes, never returned (`select:false`); JWT signed with a 32+ character secret (server refuses to start otherwise); `Secure` cookies in production over HTTPS. |
| A03 Injection | zod `.strict()` validation on every body/query/param; Mongoose `sanitizeFilter` blocks `$` operators; AI answers and user text rendered as plain text (React escaping, no `dangerouslySetInnerHTML`). |
| A04 Insecure design | All-or-nothing marks and attendance saves; audit log with before/after for marks, attendance, assignments, evaluations and admin actions; every student and teacher has a unique crypto-random initial password (bcrypt-hashed); changing it is voluntary and needs the current password. |
| A05 Misconfiguration | helmet headers + CSP (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`); CORS limited to `CLIENT_ORIGIN`; JSON body limit 100 kB; no stack traces in responses; `npm run seed` refuses to run in production. |
| A07 Authentication failures | httpOnly, SameSite=Lax session cookie (8 h); CSRF double-submit token on every state-changing request; login limited to 10 attempts / 15 min per IP + email; same message and similar timing for unknown email and wrong password; disabled users and reset passwords take effect on the next request (user reloaded from DB every request). |
| A09 Logging | Audit log in MongoDB; server logs never contain passwords, tokens or request bodies. |
| Privacy | Synthetic data only. The AI service receives only the question and subject name, with emails/phone numbers removed; AI history auto-deletes after 90 days. Report-card PDFs are generated in memory and sent with `Cache-Control: no-store`. |

## Findings in this review

| # | Finding | Risk | Action |
|---|---|---|---|
| S1 | Deprecated Mongoose `new: true` option (2 places). Not a vulnerability, but would silently return the *old* document after a future Mongoose upgrade, e.g. showing a notification as still unread. | Low | **Fixed**: `returnDocument: 'after'`. |
| S2 | Deadline reminders were created only when a student loaded notifications. Not a security issue, but a reliability gap. The new background sweep runs inside the server, takes no user input and uses the unique `(user, key)` index, so it cannot create duplicates or be triggered externally. | Low | **Fixed** (see README "Deadline reminders"). Can be switched off with `DEADLINE_SWEEP_MINUTES=0`. |
| S3 | helmet's default CSP allows `'unsafe-inline'` and any `https:` source for **styles** (needed by the Google Fonts stylesheet and Recharts inline styles). Scripts remain `'self'` only, so this does not allow script injection. | Low (accepted) | Documented. Self-hosting the font would allow a stricter `style-src`. |
| S4 | Rate-limit counters are kept in memory. They reset on restart and are not shared between several server instances. | Low for one Render instance | Documented; a shared store (e.g. Redis) would be needed if the app is scaled out. |
| S5 | No email-based password reset; only the admin can reset a student's password, and teacher passwords are reset with the scripts. | Info (design choice) | Documented. |
| S7 | Initial passwords are not forced to change (school decision). | Low | 14-char random passwords with all character classes; voluntary change in Settings; admin reset signs the student out everywhere. The confidential credential workbook is kept outside Git and the deployment. |
| S8 | `@bmspc.ac.in` login IDs are not real mailboxes (domain ownership not confirmed). | Info | No email is sent; documented in docs/accounts-and-login-ids.md. |
| S6 | The first admin is created by `npm run create-admin` from `ADMIN_BOOTSTRAP_*` values in the private `.env`; it never overwrites an existing admin. | Info | Password must be 24+ characters and changed at first sign-in (enforced). Remove it from `.env` afterwards; never commit it. |

No high or critical issues were found.

## Before any real use
Get written permission from the institution before storing real student data; use a strong unique `JWT_SECRET` and Atlas user password; restrict Atlas network access; keep `npm audit` clean; rotate the Gemini key if it is ever exposed.
