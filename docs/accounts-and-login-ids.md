# Accounts, login IDs and passwords

## Login ID formats
| Role | Format | Example |
|---|---|---|
| Student | `firstname` + `lastname` + student ID (3+ digits) `@bmspc.ac.in` | `rahulsharma001@bmspc.ac.in`, `arjunkumar1234@bmspc.ac.in` |
| Teacher | `firstname` + `lastname` `@bmspc.ac.in`; `2`, `3` … only when the name is taken | `anithasharma@bmspc.ac.in`, `anithasharma2@bmspc.ac.in` |
| Admin | unchanged (set by `npm run create-admin`) | – |

**These are login identifiers only, not mailboxes.** The school has not confirmed ownership of `bmspc.ac.in`; the app never sends email to them.

Name normalisation (`server/src/services/accountIdentity.js`): words in brackets are dropped, accents are removed, everything except `a–z` is dropped, then the first and last word are joined (`"Ánanya D'Souza"` → `ananyadsouza`). Middle names are not used.

## Student IDs
- One school-wide sequence starting at 001 (padded to 3 digits; 1000+ simply has 4 digits).
- Existing students (migration): sections in letter order **A → F** (from the section names "2nd Year – Section A…F"), and inside each section in **roll-number order**.
- New students: the server takes the next number from the `counters` collection (`{ _id: 'studentId' }`) with an atomic `$inc`, so simultaneous adds get different numbers and a number is never reused. `users.studentId` has a unique index.
- The ID and login ID are permanent: changing section or roll number does not change them.

## Passwords
- Initial passwords: 14 characters from a crypto-random generator, always with lowercase, uppercase, digit and a special character (`#$%@!*?+=`), never derived from personal data. Only the **bcrypt hash** is stored.
- No forced change at first login. Users may change it from **Change password** (current password required; new one 8+ chars with a letter and a number).
- Admin **Reset password** creates a new random password, shows it to the admin once, and signs the student out everywhere.
- New teacher accounts: there is no teacher-management screen (by design). Teachers are created only by the developer seed; the seed uses the teacher login-ID rule.

## One-time migration of the live database (Nov 2026)
Tools: `server/scripts/maintenance.js` + `server/scripts/migration/accountMigration.js`. The runner does nothing unless `MAINT_MODE` is set.
1. **Inventory** (read-only): counts, sections, users, enrolments, teaching assignments, plus a dry-run plan check.
2. **Backup**: every collection copied to `bk_<tag>_<name>` in the same database and checked with a SHA-256 of every document; manifest in `bk_<tag>__manifest`. An encrypted copy of the `users` collection also went to the service log (readable only with the private key held offline).
3. **Plan** (offline): mapping old → new login ID, student IDs, random passwords → bcrypt hashes. Only hashes are sent to the server.
4. **Migrate**: one transaction; refuses to run without a verified backup or if the accounts differ from the plan; re-running changes nothing.
5. **Verify**: counts per role, six section counts, admin byte-for-byte identical, unique login IDs / student IDs / password hashes, every other collection identical to the backup, no dangling references.

Plaintext initial passwords exist only in the confidential workbook handed to the authorised admin; they are never committed, logged or stored in the database.

Restore (only if ever needed): copy `bk_<tag>_users` back over `users` (e.g. with `mongosh`/Compass), after taking a fresh backup.
