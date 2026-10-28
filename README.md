# Student–Teacher Dashboard

A full-stack MERN web application aligned with **SDG 4 – Quality Education**. Teachers record subject-wise and topic-wise marks. Students see their own performance, trends and assignments, and can ask an AI doubt assistant (OpenAI, via the backend only).

> **Status: Milestone 6 (AI doubt assistant).** Sign-in, permissions, topic-wise marks, analytics with charts, assignments, and the AI doubt assistant (demo mode without a key; OpenAI with your own key) work. Next: polish, accessibility pass and deployment (see `docs/phase-0-plan.md`).
> Uses **synthetic (fake) demo data only**. No real student records.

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
- Planned: OpenAI API (AI assistant)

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

## Demo accounts (all fake, password = your `SEED_DEMO_PASSWORD`)
| Email | Role | Class access |
|---|---|---|
| teacher.maths@demo.local | Teacher | Mathematics in Class A and Class B |
| teacher.physics@demo.local | Teacher | Physics in Class A only |
| student1@demo.local – student3@demo.local | Student | Class A |
| student4@demo.local – student6@demo.local | Student | Class B |
| disabled@demo.local | Student (disabled) | Cannot sign in (for testing) |

There is **no public sign-up**. Teacher accounts can only be created by the seed/admin scripts, never by choosing "teacher" in a form.

## Demo marks (fake)
| Student | Maths (Class A) | Shows |
|---|---|---|
| Aarav (student1) | ~88% overall | all topics **Strong** |
| Diya (student2) | ~63% | **Needs improvement** |
| Kabir (student3) | 48%, absent for Midterm | **Needs additional support** in Derivatives; flagged for teacher |
Physics has only one quiz, so its topics show **Not enough data yet** (we never label from one test).

## Demo assignments (fake, dates relative to the day you seed)
| Assignment | Class / subject | State | Shows |
|---|---|---|---|
| Derivatives practice set | A · Maths | published, due in 5 days | upcoming deadline |
| Limits worksheet | A · Maths | closed (due 10 days ago) | Aarav on time, Diya late, Kabir missed |
| Integrals mini project | A · Maths | draft | invisible to students |
| Lab report: Kinematics | A · Physics | published, due in 9 days | Aarav already submitted |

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

## How topic analytics work
- Topic % = (sum of marks obtained in the topic) ÷ (sum of max marks for the topic) × 100, across all assessments.
- Absent ≠ 0: absences are skipped and shown as "Absent".
- Categories (provisional, set in `server/.env`): **Strong** ≥ 75%, **Needs improvement** 50–74.9%, **Needs additional support** < 50%.
- A topic is labelled only after **2+ assessments** (`MIN_ASSESSMENTS_FOR_CATEGORY`).
- "May benefit from support" = a topic needing support, or overall < 50% across 2+ assessments. It is a prompt for the teacher, not a judgement.

## Database design (Milestone 4)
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

## Security notes
- **Passwords:** bcrypt hashes (cost 12). The same error for unknown email or wrong password, and similar timing.
- **Sessions:** signed JWT in an **httpOnly, SameSite=Lax** cookie (Secure in production), valid for 8 hours. Not in localStorage.
- **Every request reloads the user from the database**, so the role always comes from the DB and disabled accounts lose access immediately.
- **CSRF:** double-submit token. Every POST/PUT/PATCH/DELETE (except login) must send the `std_csrf` cookie value in `X-CSRF-Token`.
- **Authorization on the server:** `requireAuth` → `requireRole` → resource checks in `accessService.js` (student = self only; teacher = only their assigned classes, and for marks only their assigned class **+ subject**).
- **Marks integrity:** server checks 0 ≤ marks ≤ max, every topic present, student enrolled; all-or-nothing save; every change written to the audit log with before/after.
- **Input validation:** zod with `.strict()` (unknown fields rejected). Mongoose `sanitizeFilter` blocks `$` operators from user input.
- **Rate limits:** 10 login attempts per 15 min per IP + email. General API ceiling.
- **Headers/CORS:** helmet. CORS only for `CLIENT_ORIGIN` with credentials.
- **Errors/logs:** no stack traces to users. Logs never include passwords, tokens or request bodies.
- **Privacy:** only synthetic data. Real student data needs written institutional permission first.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Configuration problem in server/.env" | Set `JWT_SECRET` (32+ chars) and `MONGODB_URI` (step 4) |
| "Seed failed: The database already has users" | Use `npm run seed:reset` (deletes and re-creates demo data) |
| "Incorrect email or password" for demo accounts | Use the `SEED_DEMO_PASSWORD` value that was in `.env` **when you ran the seed** |
| "Too many sign-in attempts" | Wait 15 minutes, or restart `npm run dev` (limits reset on restart in development) |
| Scripts blocked in PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
