# Student–Teacher Dashboard

A full-stack MERN web application aligned with **SDG 4 – Quality Education**. Teachers record subject-wise and topic-wise marks. Students see their own performance, trends and assignments, and can ask an AI doubt assistant (OpenAI, via the backend only).

> **Status: Milestone 3 (database, real sign-in, permissions).** Sign-in, sign-out, classes and server-enforced permissions work. Marks, analytics, assignments and AI come in later milestones (see `docs/phase-0-plan.md`).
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
- Planned: Recharts (charts), OpenAI API (AI assistant)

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
npm run seed:reset    # DELETES users/classes/subjects/enrollments/teaching assignments, then re-creates them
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

## Database design (Milestone 3)
```
User (student | teacher | admin)
 ├── Enrollment ───────────── Class            (student belongs to class)
 └── TeachingAssignment ──┬── Class            (teacher teaches subject to class:
                          └── Subject             this IS the teacher's permission scope)
Subject { code, name, topics: [ {_id, name} ] } (topics embedded: short, fixed list)
```
| Collection | Purpose | Key rules |
|---|---|---|
| users | Everyone who can sign in | unique email; password stored only as a bcrypt hash (`select:false`); status active/disabled |
| classes | Class/section | unique name + academic year |
| subjects | Subject with embedded topics | unique code |
| enrollments | Student ↔ class | unique pair |
| teachingassignments | Teacher ↔ class ↔ subject | unique triple |

Coming in Milestone 4: Assessment, AssessmentResult (marks), AuditLog.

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

## Security notes
- **Passwords:** bcrypt hashes (cost 12). The same error for unknown email or wrong password, and similar timing.
- **Sessions:** signed JWT in an **httpOnly, SameSite=Lax** cookie (Secure in production), valid for 8 hours. Not in localStorage.
- **Every request reloads the user from the database**, so the role always comes from the DB and disabled accounts lose access immediately.
- **CSRF:** double-submit token. Every POST/PUT/PATCH/DELETE (except login) must send the `std_csrf` cookie value in `X-CSRF-Token`.
- **Authorization on the server:** `requireAuth` → `requireRole` → resource checks in `accessService.js` (student = self only; teacher = only their assigned classes).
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
