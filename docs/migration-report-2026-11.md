# Account migration report (production, 25 Nov 2026)

No passwords, hashes or secrets are in this report.

| Step | Result |
|---|---|
| Inventory (read-only) | 267 users: 256 students, 10 teachers, 1 admin; 6 sections; 30 teaching assignments; plan check: no issues |
| Backup `20261125` | 16 collections copied to `bk_20261125_*`, every copy SHA-256 verified; encrypted copy of `users` kept offline |
| Rehearsal | Same tools on a replica-set copy of the seeded data (255 students / 10 teachers): verify OK, re-run changed 0 |
| Migrate | 266 accounts updated in one transaction (256 students + 10 teachers); admin not touched |
| Verify | OK, 0 failures, 0 warnings |

## Counts before → after
| | Before | After |
|---|---|---|
| Students | 256 | 256 |
| Teachers | 10 | 10 |
| Admins | 1 | 1 (byte-for-byte identical) |
| Section A / B / C / D / E / F | 43 / 45 / 40 / 44 / 41 / 43 | 43 / 45 / 40 / 44 / 41 / 43 |
| Section total | 256 | 256 (= total students) |
| Teaching assignments | 30 | 30 |

## Record preservation (documents identical to the backup)
assessmentresults 3825, assessments 90, assignments 93, attendancerecords 901, enrollments 256, classes 6, subjects 5, submissions 2219, teachingassignments 30, aiquestions 11, announcements 1, auditlogs 11, notifications 59, studytasks 13: all identical. Dangling references (enrolments, teaching assignments, marks, attendance entries, submissions): 0.

## Accounts
- Student IDs 001–256 (A roll order, then B … F); counter set to 256, next new student gets 257.
- 266 unique login IDs on `@bmspc.ac.in` (login IDs only, not mailboxes); 266 unique password hashes, each matching the planned password; no forced password change.
- The one student added earlier through the admin page (roll A43) is included (ID 043).
