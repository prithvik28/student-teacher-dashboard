# Student–Teacher Dashboard

A full-stack MERN web application for schools and colleges. Teachers record subject-wise and topic-wise marks. Students see their own performance, trends and assignments, and can ask an AI doubt assistant (OpenAI, via the backend only).

> **Status: Milestone 8a.** Sign-in, permissions, topic-wise marks, analytics with charts, assignments, the AI doubt assistant, attendance, at-risk alerts, weak-topic study plans, PDF report cards, subject-average charts and colour-coded scores work. Deployment guide: `docs/deployment.md`.
> Uses **synthetic (fake) demo data only**. No real student records.

## Features
**Students**
- Dashboard: classes, subject averages chart (with class average), attendance %, upcoming deadlines, topics to practise
- My marks: overall, trend chart, topic-wise table, every assessment (all colour-coded)
- **Study plan**: the 2 weakest topics in each subject with 3 concrete practice ideas each (works with no AI key; optional "Personalise with AI" when a key is set)
- **Attendance**: % per subject and overall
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
| Member | Role / areas | Contributions |
|---|---|---|
| Member 1 | _to fill_ | |
| Member 2 | _to fill_ | |
| Member 3 | _to fill_ | |

## Tech stack
- **MongoDB + Mongoose 9**: database and data models
- **Express 5**: REST API
- **React 19 + Vite 8 + React Router**: frontend
- **Node.js 22.12+**: runtime
- **bcryptjs** (password hashing), **jsonwebtoken** (session tokens), **zod** (input validation), **helmet**, **express-rate-limit**, **cookie-parser**
- **Vitest, Supertest, mongodb-memory-server, React Testing Library**: tests
- **Recharts**: charts
- **pdfkit**: report card PDFs (server)
- OpenAI API (optional, AI assistant; called from the server only)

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

`npm run seed:reset` creates the course data from `server/scripts/courseData.js` (edit that file to change it):

- **Subjects:** Maths, Physics, Chemistry, English, Computer Lab (4 topics each)
- **Sections:** 2nd Year – Section A to F, 40–45 students each (255 students)
- **Teachers** (each teaches one subject in 3 sections):

| Key | Teacher | Subject | Email | Sections |
|---|---|---|---|---|
| t1 | Ananya Iyer | Maths | ananya.iyer@demo.local | A, C, E |
| t6 | Karthik Rao | Maths | karthik.rao@demo.local | B, D, F |
| t2 | Rahul Menon | Physics | rahul.menon@demo.local | B, C, E |
| t7 | Divya Sharma | Physics | divya.sharma@demo.local | A, D, F |
| t3 | Priya Kulkarni | Chemistry | priya.kulkarni@demo.local | A, C, F |
| t8 | Naveen Gowda | Chemistry | naveen.gowda@demo.local | B, D, E |
| t4 | Arjun Reddy | English | arjun.reddy@demo.local | B, D, F |
| t9 | Lakshmi Nair | English | lakshmi.nair@demo.local | A, C, E |
| t5 | Sneha Patil | Computer Lab | sneha.patil@demo.local | A, D, F |
| t10 | Farhan Khan | Computer Lab | farhan.khan@demo.local | B, C, E |

- **Students:** `stu.<section><roll>@demo.local`, e.g. `stu.a01@demo.local` … `stu.a42@demo.local`, `stu.f43@demo.local`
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
- **Demo mode** (default): `OPENAI_API_KEY` empty → sample answers, no cost, no internet call.
- **Real AI**: put your own key in `server/.env` as `OPENAI_API_KEY=...`, restart `npm run dev`. The key stays on the server; the browser never sees it. Never paste it in chat, screenshots or GitHub. If OpenAI says the model isn't found, change `OPENAI_MODEL`.
- Safety: a system prompt keeps it academic, step by step, and it explains methods instead of handing over graded answers. Emails and phone numbers are removed before anything is sent or saved. Only the question and subject name go to OpenAI — never marks, names or other student records.
- Answers are shown as plain text (never as HTML), with an "AI can be wrong" notice.
- Limits: `AI_QUESTIONS_PER_HOUR` per student (default 20), 20-second timeout, ~700-token answers. OpenAI failures show a friendly message.
- History: each student sees only their own last 20 questions, can **Clear my history**, and MongoDB deletes records automatically after 90 days.

## Attendance
- Teacher: **Menu → Attendance**. Choose a section + subject and a date (today by default; future dates are blocked in the browser **and** on the server, using the institution time zone `APP_TIMEZONE`, default Asia/Kolkata).
- Everyone starts as **Present**; toggle Present / Late / Absent and click **Save attendance**. Saving the same day again replaces that day's register (upsert); identical saves change nothing. Every save is written to the audit log with before/after.
- Every enrolled student must have a status, and only enrolled students are accepted.
- **Attendance % = (present + late) ÷ classes marked × 100.** Late counts as attended.
- Students: **Menu → Attendance** shows their own % per subject and overall.

## At-risk alerts (teachers)
A student appears if **any** rule matches in the teacher's subject (settings in `server/src/config/analytics.js`, overridable in `.env`):

| Rule | Default | Setting |
|---|---|---|
| Low marks: overall % below the weak / fail line (after 2+ assessments) | < 40% | `AT_RISK_LOW_SCORE` (defaults to `SCORE_WEAK_BELOW`) |
| Falling trend: latest assessment % at least this far below the average of the earlier ones | 15 points | `AT_RISK_FALLING_DROP` |
| Low attendance (after 3+ marked classes) | < 75% | `AT_RISK_ATTENDANCE`, `AT_RISK_MIN_SESSIONS` |
| Missed assignments | 2 or more | `AT_RISK_MISSED_ASSIGNMENTS` |

Severity points: low marks 3, low attendance 3, falling trend 2, missed assignments 2. The list is sorted by total points (≥ 5 = high priority, 3–4 = medium), then number of reasons, then lowest overall. Disabled accounts are skipped. Note: the older "may benefit from support" flag (topic < 50%) is a softer, separate prompt; at-risk uses the fail line (40%).

## Study plan (students)
- **Menu → Study plan**: for each subject, the 2 topics with the lowest topic % (same calculation as "How topic analytics work"), each with a one-line focus and **3 practice suggestions**.
- Suggestions come from a template map keyed by topic name in `server/src/config/studyPlanTemplates.js` (all 20 course topics from `courseData.js` are covered; unknown topics get a generic plan). No AI key is needed.
- **Personalise with AI** (only shown when `OPENAI_API_KEY` is set): reuses the AI assistant's system prompt, redaction, timeout and the per-student hourly limit. Only subject and topic **names** are sent, never marks, percentages or the student's name.

## Report card (PDF)
- Students: **Download report card (PDF)** on the dashboard or My marks → `GET /api/students/me/report-card.pdf`.
- Teachers: on a student's page (from At-risk students, Attendance or Class analytics) → `GET /api/students/:id/report-card.pdf`. **Design choice (least privilege):** a teacher's PDF only includes the subject(s) **that teacher** teaches the student, and says so on the PDF.
- Contents: app name, "Demo data – not an official document", student name, roll number, section, academic year, a subject table (average %, grade, attendance %, remarks), the overall average (mean of the subject averages) and overall grade, up to 6 topics below 75%, the grade scale and the generated date (IST).
- Generated on the server with pdfkit (built-in Helvetica font, no files written to disk), sent with `Cache-Control: private, no-store`.

## Score colours and grade scale
Same thresholds on the server (`server/src/config/analytics.js` → `scoreBands`) and the client (`client/src/utils/scoreBand.js` → `scoreBand(pct)`); a client test imports the server file to check they match.

| Band | Range | Shown as |
|---|---|---|
| Good (green) | ≥ 75% | 82% in green (screen readers: "82%, Good") |
| Average (amber) | 40–74.9% | 55% in amber |
| Weak (red) | < 40% | 32% in red |

Used for marks tables, marks sheet totals (and a coloured edge on each mark cell), analytics tables and charts, the subject-average chart, attendance %, and the PDF (which prints the word, e.g. "65% (Average)"). Colours meet WCAG AA contrast, and a legend is shown next to coloured values. Change with `SCORE_GOOD_MIN` / `SCORE_WEAK_BELOW` on the server **and** `SCORE_BANDS` in the client helper.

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
- Categories (provisional, set in `server/.env`): **Strong** ≥ 75%, **Needs improvement** 50–74.9%, **Needs additional support** < 50%.
- A topic is labelled only after **2+ assessments** (`MIN_ASSESSMENTS_FOR_CATEGORY`).
- "May benefit from support" = a topic needing support, or overall < 50% across 2+ assessments. It is a prompt for the teacher, not a judgement.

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
AiQuestion { student, subject?, question (redacted), answer, mode: openai|demo, createdAt (TTL 90 days) }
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

## API (so far)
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
| GET | `/api/assistant/options` | student | `{ mode: demo|openai, subjects }` |
| POST | `/api/assistant/ask` | student | `{ question, subjectId? }`; per-student hourly limit; 503 if OpenAI fails |
| GET / DELETE | `/api/assistant/history` | student | own last 20 / clear own history |
| GET | `/api/attendance/classes/:classId/subjects/:subjectId?date=YYYY-MM-DD` | teacher of that pair | the day's register (default today); unsaved days return everyone as `present`; 400 for future / invalid dates |
| PUT | `/api/attendance/classes/:classId/subjects/:subjectId` | teacher of that pair | `{ date, entries: [{ studentId, status: present\|absent\|late }] }`; every enrolled student exactly once; upsert (201 new, 200 updated / unchanged); audited |
| GET | `/api/attendance/classes/:classId/subjects/:subjectId/summary` | teacher of that pair | attendance % per student (+ present / late / absent counts, band) |
| GET | `/api/attendance/me` | student | own attendance per subject + overall |
| GET | `/api/analytics/at-risk?classId&subjectId` | teacher | at-risk students in their own pairs, sorted by severity, with reasons; 403 for a section / pair they don't teach |
| GET | `/api/analytics/me/subject-averages` | student | own average % per subject + band + class average |
| GET | `/api/analytics/students/:id/subject-averages` | teacher of that student | only the subject(s) this teacher teaches the student, + attendance % |
| GET | `/api/study-plan/me` | student | own weakest topics per subject with 3 suggestions each; `aiAvailable` |
| POST | `/api/study-plan/me/personalise` | student | optional AI version; 409 in demo mode; shares the AI hourly limit; 503 if OpenAI fails |
| GET | `/api/students/me/report-card.pdf` | student | own report card (`application/pdf`) |
| GET | `/api/students/:id/report-card.pdf` | that student, or a teacher of their class | teacher version = only the teacher's subject(s); 403 otherwise |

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
