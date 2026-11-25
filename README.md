# BMS PUBLIC SCHOOL – learning & progress portal

A full-stack MERN web application for schools and colleges. Teachers record subject-wise and topic-wise marks. Students see their own performance, trends and assignments, and can ask an AI doubt assistant (Google Gemini, via the backend only).

> **Status: Final (Milestone 9 complete, 23 Nov 2026).** All planned features work and are tested: sign-in and permissions, topic-wise marks, analytics with charts, assignments with feedback, the AI doubt assistant / tutor, attendance, at-risk alerts, study plan and planner, remedial learning, notifications (with automatic deadline reminders), announcements, PDF report cards, profile & settings, and the admin page for student accounts. See "Project status" at the end. Deployment guide: `docs/deployment.md`.
> Uses **synthetic (fake) demo data only**. No real student records.

## Features
**Students**
- Dashboard: classes, subject averages chart (with class average), attendance %, upcoming deadlines, topics to practise
- My marks: overall, trend chart, topic-wise table, every assessment (all colour-coded)
- **Study plan**: the 2 weakest topics in each subject with 3 concrete practice ideas each (works with no AI key; optional "Personalise with AI" when a key is set)
- **Attendance**: % per subject and overall, plus a date-wise **Attendance History** (every recorded class with date, subject and Present / Late / Absent; filter by subject, month or date; newest first)
- **Report card (PDF)** download
- Assignments (submit a note/link) and the AI doubt assistant

**Teachers** (only their own sections + subject)
- Dashboard with **at-risk alerts**, classes, recent assessments, open assignments, topics needing attention
- Enter marks (topic-wise, validated, audited), class analytics with charts
- **Attendance**: pick section + subject + date, everyone starts Present, toggle Present / Late / Absent, save; section summary with attendance % per student
- **At-risk students** list with reason badges, sorted by severity, linking to a **student page** (subject-average chart + report card PDF for the teacher's subject)
- Assignments: draft → publish → close, submissions with late / missed status

**Everywhere:** marks and percentages are colour-coded green / amber / red, shown as the coloured percentage only, with a hidden word (Good / Average / Weak) for screen readers (see "Score colours").

## Team
> Placeholders: replace each `[TO FILL]` with the real name, register number and work done. Names are not invented here.

| Member | Name / Reg. no. | Role / areas | Main contributions |
|---|---|---|---|
| Member 1 | [TO FILL] | [TO FILL, e.g. backend: models, API, security] | [TO FILL] |
| Member 2 | [TO FILL] | [TO FILL, e.g. frontend: pages, charts, accessibility] | [TO FILL] |
| Member 3 | [TO FILL] | [TO FILL, e.g. testing, deployment, documentation] | [TO FILL] |

**Project documents:** `docs/architecture.md` (diagrams) · `docs/project-report.md` (report) · `docs/viva-qa.md` (viva questions) · `docs/accessibility-review.md` · `docs/security-review.md` · `docs/deployment.md` · `docs/phase-0-plan.md` · `docs/wireframes.md`

## Tech stack
- **MongoDB + Mongoose 9**: database and data models
- **Express 5**: REST API
- **React 19 + Vite 8 + React Router**: frontend
- **Node.js 22.12+**: runtime
- **bcryptjs** (password hashing), **jsonwebtoken** (session tokens), **zod** (input validation), **helmet**, **express-rate-limit**, **cookie-parser**
- **Vitest, Supertest, mongodb-memory-server, React Testing Library**: tests
- **Recharts**: charts
- **pdfkit**: report card PDFs (server)
- Google Gemini API (optional, AI assistant; called from the server only)

## Project structure
```
student-teacher-dashboard/
  client/                 React app (Vite)
    src/api/              fetch helper (cookies + CSRF header)
    src/auth/             AuthContext: who is signed in
    src/routes/           ProtectedRoute: page guards
    src/hooks/            useApi: load data with loading/error states
    src/components/ui/    Button, TextField, Card, Alert, EmptyState, PageHeader
    src/layouts/          AppShell (top bar + side menu)
    src/pages/            one file per screen (auth/, student/, teacher/)
    src/config/           menus per role
  server/                 Express API
    src/config/           env settings + database connection
    src/models/           Mongoose schemas
    src/routes/           URL -> middleware -> controller
    src/controllers/      request handlers
    src/services/         shared logic (tokens, access rules)
    src/middleware/       auth, roles, CSRF, validation, rate limits, errors
    src/validators/       zod schemas
    scripts/              seed script + fake demo data
    tests/
  docs/                   plan, wireframes
```

## Setup on Windows (PowerShell)

### 1. Check Node.js
```powershell
node -v   # must be v22.12.0 or newer (or v20.19+)
```

### 2. Install dependencies (from the project root)
```powershell
npm install
```

### 3. Get a MongoDB database
Local **MongoDB Community Server** (runs as a Windows service), or a **MongoDB Atlas** cluster.

### 4. Create your environment file
```powershell
Copy-Item server\.env.example server\.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad server\.env
```
In Notepad:
- `JWT_SECRET`: paste the long random text the `node -e` command printed.
- `SEED_DEMO_PASSWORD`: choose a password (8+ characters) for the fake demo accounts.
- `MONGODB_URI`: leave as is for local MongoDB, or paste your Atlas string.

**Never commit `.env`** (it is in `.gitignore`). The server refuses to start if `JWT_SECRET` is missing or too short.

### 5. Create the demo data (fake people)
```powershell
npm run seed          # only works on an empty database
npm run seed:reset    # DELETES all demo collections (users, classes, marks, audit logs...), then re-creates them
```

### 6. Run in development
```powershell
npm run dev
```
Open http://localhost:5173 and sign in with a demo account.

### 7. Tests and production build
```powershell
npm test
npm run build
```

## Demo data (all FAKE, password = your `SEED_DEMO_PASSWORD`)

> **Login IDs:** `@bmspc.ac.in` addresses are **login identifiers only**. The school has not confirmed ownership of that domain, nothing is ever emailed to them, and no mailbox should be assumed to exist. See [docs/accounts-and-login-ids.md](docs/accounts-and-login-ids.md).
>
> A local `seed:reset` gives every seeded account the one `SEED_DEMO_PASSWORD` (local/dev only; refused in production). The live database instead has a **unique random password per student and teacher** (one-time migration, Nov 2026).

`npm run seed:reset` creates the course data from `server/scripts/courseData.js` (edit that file to change it):

- **Subjects:** Maths, Physics, Chemistry, English, Computer Lab (4 topics each)
- **Sections:** 2nd Year – Section A to F, 40–45 students each (255 students)
- **Teachers** (each teaches one subject in 3 sections):

| Key | Teacher | Subject | Login ID | Sections |
|---|---|---|---|---|
| t1 | Ananya Iyer | Maths | ananyaiyer@bmspc.ac.in | A, C, E |
| t6 | Karthik Rao | Maths | karthikrao@bmspc.ac.in | B, D, F |
| t2 | Rahul Menon | Physics | rahulmenon@bmspc.ac.in | B, C, E |
| t7 | Divya Sharma | Physics | divyasharma@bmspc.ac.in | A, D, F |
| t3 | Priya Kulkarni | Chemistry | priyakulkarni@bmspc.ac.in | A, C, F |
| t8 | Naveen Gowda | Chemistry | naveengowda@bmspc.ac.in | B, D, E |
| t4 | Arjun Reddy | English | arjunreddy@bmspc.ac.in | B, D, F |
| t9 | Lakshmi Nair | English | lakshminair@bmspc.ac.in | A, C, E |
| t5 | Sneha Patil | Computer Lab | snehapatil@bmspc.ac.in | A, D, F |
| t10 | Farhan Khan | Computer Lab | farhankhan@bmspc.ac.in | B, C, E |

- **Students:** `firstname+lastname+studentID@bmspc.ac.in` with student IDs 001–255 (Section A roll order first, then B … F), e.g. `mihirjoshi001@bmspc.ac.in`
  (A 42, B 45, C 40, D 44, E 41, F 43 students)
- **Fake marks:** 3 assessments per section × subject (Unit Test 1, Unit Test 2, Midterm)
- **Fake assignments:** per section × subject, 2 closed (with on-time / late / missed submissions) and 1 published, due in 4–10 days
- **Fake attendance:** the last 30 weekdays for every section × subject (900 registers, one document per class session). Most students attend 80–98%; 2 students per section are under 75% and usually miss the second closed assignment, so the at-risk alerts have examples.
- Seeding takes about 3 seconds on a local/in-memory MongoDB (everything is bulk-inserted with `insertMany`; Atlas is slower because of network round trips).

The automated tests still use the small dataset in `server/scripts/demoData.js`.

## How assignments work
- **Draft** (only the teacher sees it) → **Published** (students see it and can submit) → **Closed** (no more submissions). Only drafts can be deleted; closed assignments can't be edited.
- Publishing needs a due date in the future.
- Students submit a note and/or an `http(s)` link (no file uploads yet). Re-submitting updates the same record.
- **Late** is worked out when reading (submitted after the due time), so moving the deadline updates it. Not submitted + past due or closed = **Missed**.
- Times are stored in UTC and shown in the viewer's own time zone.

## Deploying online
See **docs/deployment.md**: GitHub (code) → MongoDB Atlas free cluster (database) → Render free Web Service (one server for the API and the built React app). In production (`NODE_ENV=production`) Express serves `client/dist`, cookies are `Secure`, and `npm run seed` refuses to run.

## AI doubt assistant
- Students only: **Menu → AI doubt assistant**. Pick a subject (optional), type a question (5–1000 characters), click **Ask**.
- **Demo mode** (default): `GEMINI_API_KEY` empty → sample answers, no cost, no internet call.
- **Real AI**: put your own key in `server/.env` as `GEMINI_API_KEY=...`, restart `npm run dev`. The key stays on the server; the browser never sees it. Never paste it in chat, screenshots or GitHub. If Gemini says the model isn't found, change `GEMINI_MODEL`. `GEMINI_TIMEOUT_MS` sets the timeout (default 20000).
- Safety: a system prompt keeps it academic, step by step, and it explains methods instead of handing over graded answers. Emails and phone numbers are removed before anything is sent or saved. Only the question and subject name go to Gemini (Personal mode also adds a name-free summary of the student's topic levels), never names or other student records.
- Answers are shown as plain text (never as HTML), with an "AI can be wrong" notice.
- Limits: `AI_QUESTIONS_PER_HOUR` per student (default 20), 20-second timeout, ~700-token answers. Gemini failures show a friendly message.
- History: each student sees only their own last 20 questions, can **Clear my history**, and MongoDB deletes records automatically after 90 days.

## Attendance
- Teacher: **Menu → Attendance**. Choose a section + subject and a date (today by default; future dates are blocked in the browser **and** on the server, using the institution time zone `APP_TIMEZONE`, default Asia/Kolkata).
- Everyone starts as **Present**; toggle Present / Late / Absent and click **Save attendance**. Saving the same day again replaces that day's register (upsert); identical saves change nothing. Every save is written to the audit log with before/after.
- Every enrolled student must have a status, and only enrolled students are accepted.
- **Attendance % = (present + late) ÷ classes marked × 100.** Late counts as attended.
- Students: **Menu → Attendance** shows their own % per subject and overall.
- Below that, **Attendance History** lists every class the student was marked in: the real register date, subject and status, newest first. Filters: subject, month, or one date. The rows come from the same `attendancerecords` documents as the percentages (one row per register that contains the student), so the counts always match the summary; nothing is copied, stored again or recalculated. Students only ever receive their own entry from each register.

## At-risk alerts (teachers)
A student appears if **any** rule matches in the teacher's subject (settings in `server/src/config/analytics.js`, overridable in `.env`):

| Rule | Default | Setting |
|---|---|---|
| Low marks: overall % below the weak / fail line (after 2+ assessments) | < 40% | `AT_RISK_LOW_SCORE` (defaults to `LEVEL_REMEDIAL_BELOW`) |
| Falling trend: latest assessment % at least this far below the average of the earlier ones | 15 points | `AT_RISK_FALLING_DROP` |
| Low attendance (after 3+ marked classes) | < 75% | `AT_RISK_ATTENDANCE`, `AT_RISK_MIN_SESSIONS` |
| Missed assignments | 2 or more | `AT_RISK_MISSED_ASSIGNMENTS` |

Severity points: low marks 3, low attendance 3, falling trend 2, missed assignments 2. The list is sorted by total points (≥ 5 = high priority, 3–4 = medium), then number of reasons, then lowest overall. Disabled accounts are skipped. Note: the older "may benefit from support" flag (topic < 50%) is a softer, separate prompt; at-risk uses the fail line (40%).

## Study plan (students)
- **Menu → Study plan**: for each subject, the 2 topics with the lowest topic % (same calculation as "How topic analytics work"), each with a one-line focus and **3 practice suggestions**.
- Suggestions come from a template map keyed by topic name in `server/src/config/studyPlanTemplates.js` (all 20 course topics from `courseData.js` are covered; unknown topics get a generic plan). No AI key is needed.
- **Personalise with AI** (only shown when `GEMINI_API_KEY` is set): reuses the AI assistant's system prompt, redaction, timeout and the per-student hourly limit. Only subject and topic **names** are sent, never marks, percentages or the student's name.

## Report card (PDF)
- Students: **Download report card (PDF)** on the dashboard or My marks → `GET /api/students/me/report-card.pdf`.
- Teachers: on a student's page (from At-risk students, Attendance or Class analytics) → `GET /api/students/:id/report-card.pdf`. **Design choice (least privilege):** a teacher's PDF only includes the subject(s) **that teacher** teaches the student, and says so on the PDF.
- Contents: app name, "Demo data – not an official document", student name, roll number, section, academic year, a subject table (average %, grade, attendance %, remarks), the overall average (mean of the subject averages) and overall grade, up to 6 topics below 75%, the grade scale and the generated date (IST).
- Generated on the server with pdfkit (built-in Helvetica font, no files written to disk), sent with `Cache-Control: private, no-store`.

## Performance levels (four levels, used everywhere)
Same thresholds on the server (`server/src/config/analytics.js` → `scoreBands`) and the client (`client/src/utils/scoreBand.js`); a client test imports the server file to check they match.

| Level | Range | Colour |
|---|---|---|
| Strong performance | ≥ 80% | mint green |
| Satisfactory | 60–79.9% | sky blue |
| Needs improvement | 40–59.9% | soft peach |
| Remedial learning recommended | < 40% | soft rose |

Used for marks, topic labels, analytics, charts, attendance %, the study plan, remedial learning and the PDF (which prints the word, e.g. "65% (Satisfactory)"). Screen readers hear the level word too, so meaning is never colour alone. Change with `LEVEL_STRONG_MIN`, `LEVEL_SATISFACTORY_MIN`, `LEVEL_REMEDIAL_BELOW` in `server/.env` **and** `SCORE_BANDS` in the client helper.

**Report card grade scale** (provisional; `gradeScale` in `server/src/config/analytics.js`):

| Average | Grade | Remark |
|---|---|---|
| ≥ 90% | O | Outstanding |
| 80–89.9% | A+ | Excellent |
| 70–79.9% | A | Very good |
| 60–69.9% | B+ | Good |
| 50–59.9% | B | Satisfactory |
| 40–49.9% | C | Pass |
| < 40% | F | Needs additional support |

## How topic analytics work
- Topic % = (sum of marks obtained in the topic) ÷ (sum of max marks for the topic) × 100, across all assessments.
- Absent ≠ 0: absences are skipped and shown as "Absent".
- Topic levels use the four performance levels above.
- A topic is labelled only after **2+ assessments** (`MIN_ASSESSMENTS_FOR_CATEGORY`).
- "May benefit from support" = a topic below 40%, or overall < 40% across 2+ assessments. It is a prompt for the teacher, not a judgement.

## Database design
```
User (student | teacher | admin)
 ├── Enrollment ───────────── Class            (student belongs to class)
 └── TeachingAssignment ──┬── Class            (teacher teaches subject to class:
                          └── Subject             this IS the teacher's permission scope)
Subject { code, name, topics: [ {_id, name} ] } (topics embedded: short, fixed list)
Assessment { class, subject, title, type, date, topics: [{topic, name, maxMarks}], totalMax }
AssessmentResult { assessment, student, class, subject, absent, topicScores: [{topic, obtained}], total, percentage }
AuditLog { actor, action, entityType, entityId, before, after, createdAt }
Assignment { class, subject, createdBy, title, instructions, dueAt, status: draft|published|closed, publishedAt, closedAt }
Submission { assignment, student, note, link, submittedAt }
AiQuestion { student, subject?, question (redacted), answer, mode: gemini|demo, createdAt (TTL 90 days) }
AttendanceRecord { class, subject, teacher, date (day, midnight UTC), entries: [{ student, status: present|absent|late }] }
```
| Collection | Purpose | Key rules |
|---|---|---|
| users | Everyone who can sign in | unique email; password stored only as a bcrypt hash (`select:false`); status active/disabled |
| classes | Class/section | unique name + academic year |
| subjects | Subject with embedded topics | unique code |
| enrollments | Student ↔ class | unique pair |
| teachingassignments | Teacher ↔ class ↔ subject | unique triple |
| assessments | A test for one class + subject, with topic max marks | topics must belong to the subject; max 1–1000 |
| assessmentresults | One student's topic marks | unique (assessment, student); 0 ≤ marks ≤ topic max |
| auditlogs | Who changed what, when (before/after) | written on every assessment/marks/assignment/submission change |
| assignments | Homework for one class + subject | status draft/published/closed; title ≤120, instructions ≤5000 |
| submissions | A student's hand-in | unique (assignment, student); link must be http(s) |
| aiquestions | A student's AI question + answer | private to that student; auto-deleted after 90 days |
| attendancerecords | One register per class session (section + subject + day) with an entry per student | unique (class, subject, date); one doc per session keeps the count small (900 for the seed); index on `entries.student` for "my attendance" |

## API
All responses: `{ success: true, data: ... }` or `{ success: false, error: { message, fields? } }`.

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/health` | anyone | 200 or 503 with database status |
| POST | `/api/auth/login` | anyone | body `{ email, password }`. Sets `std_session` (httpOnly) and `std_csrf` cookies. 401 wrong details, 403 disabled, 400 invalid input, 429 too many attempts |
| POST | `/api/auth/logout` | signed in | needs `X-CSRF-Token` header. Clears cookies |
| GET | `/api/auth/me` | signed in | current user (no password hash) |
| GET | `/api/me/classes` | student / teacher | student: enrolled classes. Teacher: assigned class + subject rows with student counts |
| GET | `/api/classes/:id/students?page&limit` | teacher of that class | 403 for other classes. limit ≤ 100 |
| GET | `/api/students/:id` | that student, or a teacher of their class | 403 otherwise (stops "change the id in the URL" attacks) |
| GET | `/api/assessments?classId&subjectId&limit` | teacher | only their class + subject pairs; includes marks entered + class average |
| POST | `/api/assessments` | teacher of that class **and** subject | body `{ classId, subjectId, title, type, date: "YYYY-MM-DD", topics: [{ topicId, maxMarks }] }` |
| GET | `/api/assessments/:id` | teacher of it | marks sheet: assessment + class students + saved marks |
| PUT | `/api/assessments/:id/results` | teacher of it | body `{ results: [{ studentId, absent, topicScores: [{ topicId, obtained }] }] }`. All rows checked first; any error → nothing saved |
| GET | `/api/analytics/me` | student | own subjects: overall, topics + category, trend, results |
| GET | `/api/analytics/classes/:classId/subjects/:subjectId` | teacher of that pair | topic averages, assessment averages, students + flags |
| GET | `/api/analytics/teacher-overview` | teacher | dashboard summary across their classes |
| GET | `/api/assignments?classId&subjectId` | teacher | own class + subject pairs, with submitted / late counts |
| POST | `/api/assignments` | teacher of that pair | `{ classId, subjectId, title, instructions, dueAt (ISO), publish }` |
| PATCH | `/api/assignments/:id` | teacher of it | edit title / instructions / dueAt (409 once closed) |
| POST | `/api/assignments/:id/publish` · `/close` | teacher of it | draft → published → closed (409 for wrong order) |
| DELETE | `/api/assignments/:id` | teacher of it | drafts only |
| GET | `/api/assignments/:id/submissions` | teacher of it | class list with each student's status |
| GET | `/api/assignments/mine` | student | published + closed work in own classes, own status only |
| GET | `/api/assignments/mine/:id` | enrolled student | drafts return 404 |
| PUT | `/api/assignments/mine/:id/submission` | enrolled student | `{ note, link }`; 409 if closed |
| GET | `/api/assistant/options` | student | `{ mode: demo|gemini, subjects }` |
| POST | `/api/assistant/ask` | student | `{ question, subjectId? }`; per-student hourly limit; 503 if Gemini fails |
| GET / DELETE | `/api/assistant/history` | student | own last 20 / clear own history |
| GET | `/api/attendance/classes/:classId/subjects/:subjectId?date=YYYY-MM-DD` | teacher of that pair | the day's register (default today); unsaved days return everyone as `present`; 400 for future / invalid dates |
| PUT | `/api/attendance/classes/:classId/subjects/:subjectId` | teacher of that pair | `{ date, entries: [{ studentId, status: present\|absent\|late }] }`; every enrolled student exactly once; upsert (201 new, 200 updated / unchanged); audited |
| GET | `/api/attendance/classes/:classId/subjects/:subjectId/summary` | teacher of that pair | attendance % per student (+ present / late / absent counts, band) |
| GET | `/api/attendance/me` | student | own attendance per subject + overall |
| GET | `/api/attendance/me/history?subjectId=&month=YYYY-MM&date=YYYY-MM-DD` | student | own date-wise attendance `{ records: [{ date, subjectId, subjectName, status }], total, subjects, months }`, newest first; all filters optional (date wins over month); unknown parameters → 400; read-only |
| GET | `/api/analytics/at-risk?classId&subjectId` | teacher | at-risk students in their own pairs, sorted by severity, with reasons; 403 for a section / pair they don't teach |
| GET | `/api/analytics/me/subject-averages` | student | own average % per subject + band + class average |
| GET | `/api/analytics/students/:id/subject-averages` | teacher of that student | only the subject(s) this teacher teaches the student, + attendance % |
| GET | `/api/study-plan/me` | student | own weakest topics per subject with 3 suggestions each; `aiAvailable` |
| POST | `/api/study-plan/me/personalise` | student | optional AI version; 409 in demo mode; shares the AI hourly limit; 503 if Gemini fails |
| GET | `/api/students/me/report-card.pdf` | student | own report card (`application/pdf`) |
| GET | `/api/students/:id/report-card.pdf` | that student, or a teacher of their class | teacher version = only the teacher's subject(s); 403 otherwise |
| POST | `/api/auth/change-password` | signed in | `{ currentPassword, newPassword }` (8+ chars, a letter and a number); voluntary (Settings → Change password); rate limited |

**Admin (student accounts only; teachers, sections and subjects are provisioned with the scripts)**

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/admin/classes` | admin | sections, for the "Add student" form and filter |
| GET | `/api/admin/students?classId&status&q` | admin | student list with section and status; `q` searches name / email / roll number |
| POST | `/api/admin/students` | admin | `{ name, rollNumber, classId }`; the **server** assigns the next student ID and login ID, creates the account + enrolment, and returns a **random initial password once** (409 if the roll number exists) |
| PATCH | `/api/admin/students/:id/status` | admin | `{ status: active\|disabled }`; disabling signs the student out at once; audited |
| POST | `/api/admin/students/:id/reset-password` | admin | new random password (shown once to the admin); old password and sessions stop working; audited |

**Milestone 9**

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/notifications?unread&page&limit` | signed in | my notifications (newest first) + `unreadCount`; for students it also tops up any missing deadline reminders |
| POST | `/api/notifications/:id/read` | owner | 404 for someone else's notification |
| POST | `/api/notifications/read-all` | signed in | marks all mine as read |
| GET | `/api/announcements` | student / teacher | student: announcements for own classes; teacher: the ones they posted |
| POST | `/api/announcements` | teacher of that pair | `{ classId, subjectId, title, body }`; notifies the class |
| DELETE | `/api/announcements/:id` | teacher who posted it | |
| GET | `/api/remedial/overview?classId&subjectId` | teacher of that pair | students below 40% grouped by topic + a suggested remedial assignment |
| GET | `/api/remedial/progress?classId&subjectId` | teacher of that pair | remedial assignments with before / after topic % |
| POST | `/api/remedial/assign` | teacher of that pair | `{ classId, subjectId, topicId, studentIds[], title, instructions, dueAt, maxMarks? }`; only the chosen enrolled students see it; no duplicates |
| GET | `/api/remedial/me` | student | my remedial work, private to me |
| GET | `/api/study-tasks?from&to` | student | my planner tasks (YYYY-MM-DD range), streak, minutes goal |
| POST | `/api/study-tasks` | student | `{ title, subjectName, day, minutes, kind }` |
| POST | `/api/study-tasks/generate` | student | "Plan my next 7 days" from my weakest topics |
| PATCH / DELETE | `/api/study-tasks/:id` | owner | edit / tick done / delete |
| GET / PATCH | `/api/me/profile` | signed in | phone, bio, notification switches, daily study minutes |
| PUT | `/api/assignments/:id/submissions/:studentId/evaluate` | teacher of it | `{ marks?, feedback }`; marks ≤ the assignment's max marks; notifies the student; audited |

## Security notes
- **Passwords:** bcrypt hashes (cost 12). The same error for unknown email or wrong password, and similar timing.
- **Sessions:** signed JWT in an **httpOnly, SameSite=Lax** cookie (Secure in production), valid for 8 hours. Not in localStorage.
- **Every request reloads the user from the database**, so the role always comes from the DB and disabled accounts lose access immediately.
- **CSRF:** double-submit token. Every POST/PUT/PATCH/DELETE (except login) must send the `std_csrf` cookie value in `X-CSRF-Token`.
- **Authorization on the server:** `requireAuth` → `requireRole` → resource checks in `accessService.js` (student = self only; teacher = only their assigned classes, and for marks only their assigned class **+ subject**).
- **Marks integrity:** server checks 0 ≤ marks ≤ max, every topic present, student enrolled; all-or-nothing save; every change written to the audit log with before/after.
- **Input validation:** zod with `.strict()` (unknown fields rejected). Mongoose `sanitizeFilter` blocks `$` operators from user input.
- **Attendance (M8a):** a teacher can only read / save registers for a section + subject in their TeachingAssignment (403 otherwise, even for another subject in their own section). Dates must be real days and not in the future (checked on the server). Only enrolled students, each exactly once; all-or-nothing save; audit log with before/after. Students only get their own attendance (`/me`, id from the session).
- **At-risk alerts:** the scope is built from the teacher's own TeachingAssignment rows, so another teacher's sections can never appear; asking for one with `classId`/`subjectId` returns 403 (tested).
- **Study plan:** `/me` only (id from the session). The AI version sends only subject/topic names through the same redaction, limits and timeout as the assistant.
- **Report cards:** same check as the student profile (`canAccessStudent`): students only their own (403 for anyone else), teachers only students in their classes and only their subject(s). PDFs are generated in memory, never stored, and sent with `no-store`. Filenames use only the roll number.
- **Rate limits:** 10 login attempts per 15 min per IP + email. General API ceiling.
- **Headers/CORS:** helmet. CORS only for `CLIENT_ORIGIN` with credentials.
- **Errors/logs:** no stack traces to users. Logs never include passwords, tokens or request bodies.
- **Privacy:** only synthetic data. Real student data needs written institutional permission first.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Configuration problem in server/.env" | Set `JWT_SECRET` (32+ chars) and `MONGODB_URI` (step 4) |
| "Seed failed: The database already has users" | Use `npm run seed:reset` (deletes and re-creates demo data) |
| "Download report card" shows a JSON error | You are signed out (401) or the student isn't yours (403); sign in again |
| "Incorrect email or password" for demo accounts | Use the `SEED_DEMO_PASSWORD` value that was in `.env` **when you ran the seed** |
| "Too many sign-in attempts" | Wait 15 minutes, or restart `npm run dev` (limits reset on restart in development) |
| Scripts blocked in PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |

## Admin page (M8b)

**Admin sign-in:** the login page has a separate outlined **Admin Login** button below the Student / Teacher choice. It only switches the page to admin wording and instructions; it uses the same email + password sign-in, and the **server** decides the real role. A student or teacher who picks Admin Login still lands in their own area, and every `/api/admin/*` route returns 403 for non-admins.

An **admin** can open **Manage students** to:
- **Add a student** (name, roll number, section). The server assigns the next **student ID** and **login ID** (e.g. `rahulsharma256@bmspc.ac.in`) and a **random initial password**, shown to the admin once.
- **Disable / enable** a student. Disabled students cannot sign in and are signed out at once; their marks and attendance are kept.
- **Reset a password**. The old password stops working, the student is signed out everywhere, and a new random password is shown once.

**Password changes:** students and teachers are **not** forced to change their initial password. Anyone can change it voluntarily (**Change password** in the top bar or Profile/Settings); the current password is required and the new one needs 8+ characters with a letter and a number. The forced-change mechanism (`mustChangePassword`) still exists in the server for the admin bootstrap only.

**Create the first admin account** (works on Atlas too, using `MONGODB_URI` in `server/.env`). Set these in your private `server/.env` (never commit them), then run the script once from `server`:
```powershell
# server/.env
# ADMIN_BOOTSTRAP_EMAIL=you@yourschool.example
# ADMIN_BOOTSTRAP_NAME=School Admin        (optional)
# ADMIN_BOOTSTRAP_PASSWORD=<your own password, 24+ characters>
npm run create-admin
```
- If any admin account already exists, it changes nothing.
- It refuses an email that already belongs to another account.
- The new admin must change the password at first sign-in.
- Remove `ADMIN_BOOTSTRAP_PASSWORD` from `.env` after it succeeds.

For local demos, `npm run seed:reset` also creates `admin@demo.local` with the demo password (seeding is refused in production).


## Milestone 9: redesign and new features
- **New look:** pastel theme (lavender, mint, sky blue, soft peach on white), soft "3D" buttons that press down, icons in the menu, stat tiles, progress bars, a login page with an illustration and Student / Teacher tabs. Brand name: **BMS PUBLIC SCHOOL** (change it in `client/src/config/brand.js` and `server/src/config/brand.js`).
- **Remedial learning:** `/teacher/remedial` groups students below 40% by topic, suggests a remedial assignment, and the teacher edits and approves it for chosen students only (no duplicates). Students see it privately on `/student/remedial`, with before/after topic %.
- **Notifications:** bell in the top bar with unread count (refreshes on every page change, every 60 s and after "mark as read"); `/student/notifications`, `/teacher/notifications`. Sent for new assignments, deadlines within 48 h, marks updates, teacher feedback, announcements, remedial work and new submissions (teachers). Users can switch types off in Profile & settings.
- **Announcements:** teachers post to a class; students are notified.
- **Assignments:** optional maximum marks; teachers give marks + written feedback; students see feedback, status tabs and a subject filter.
- **Study planner:** daily tasks, weekly view, minutes goal, streak, and "Plan my next 7 days" from weak topics.
- **AI tutor:** General mode and Personal mode (adds a name-free summary of the student's own topic levels). Without `GEMINI_API_KEY` it stays in clearly labelled demo mode.
- **Profile & settings:** phone, short bio, notification switches, daily study goal, password.
- **Achievements:** badges worked out from real data (streaks, on-time work, strong subjects, attendance).
- New API: `/api/notifications`, `/api/announcements`, `/api/remedial`, `/api/study-tasks`, `/api/me/profile`, `PUT /api/assignments/:id/submissions/:studentId/evaluate`.
- New collections: `notifications`, `announcements`, `studytasks`. Existing records are untouched; new fields (e.g. `Assignment.kind`, `Submission.feedback`, `User.preferences`) have safe defaults, so no migration is needed.

### Deadline reminders (final)
- The server creates "Due soon" reminders by itself: a background sweep runs at start-up and then every `DEADLINE_SWEEP_MINUTES` (default 15, `0` = off) for every published assignment due in the next 48 hours, for each student in its audience (whole class, or only the chosen students for remedial work) who has not submitted.
- Reminders are also created straight away when a teacher publishes work that is already due within 48 hours or moves a deadline into that window, and (as a safety net for free hosts that sleep) when a student loads notifications.
- **No duplicates:** each reminder has the key `deadline:<assignmentId>`, and a unique `(user, key)` index in MongoDB guarantees one per student per assignment even if two sweeps run at once. Students who switched deadline notifications off get none.

## Project status (final)
**Completed:** every feature listed above, plus the final-milestone work: deprecated Mongoose options replaced (`returnDocument: 'after'`), every page lazy-loaded (first-load JavaScript down from 374 kB to 282 kB, 109 → 89 kB gzipped), reliable deadline reminders, tables that scroll sideways on phones (and can be scrolled with the keyboard), a colour-contrast fix, date-wise student Attendance History with subject / month / date filters, avatar initials and admin search-box polish, full API documentation, diagrams, report, viva Q&A and accessibility / security reviews (`docs/`).

**Admin scope (final decision):** the admin page manages **student accounts only** (view, add, enable / disable, reset password). Teachers, sections, subjects and teaching assignments are created with the seed / course-data scripts (`server/scripts/`).

**Optional features deliberately skipped:** file uploads for submissions (note + link only), CSV bulk import, cloud migration (AWS). The Render + Atlas deployment in `docs/deployment.md` is unchanged.

**Known limitations:**
- Demo / synthetic data only; one institution and one academic year.
- Render's free plan sleeps when idle: the first request can take ~30–50 s, and the reminder sweep pauses while asleep (students still get reminders when they open the app).
- The AI tutor needs your own `GEMINI_API_KEY`; without it, it runs in clearly labelled demo mode.
- Notifications appear inside the app only (no email / SMS).
- The Plus Jakarta Sans font loads from Google Fonts; offline it falls back to the system font.
