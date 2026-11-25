# Architecture – BMS PUBLIC SCHOOL learning & progress portal

The diagrams use Mermaid (GitHub draws them automatically). Ready-made PNG copies for the report and slides are in `docs/diagrams/` (1-system-overview … 6-frontend-structure).

## 1. System overview

```mermaid
flowchart LR
  subgraph Browser
    SPA["React 19 SPA (Vite build)<br/>pages loaded on demand"]
  end
  subgraph Render["Render Web Service (one Node.js process)"]
    STATIC["Express static: client/dist"]
    API["Express 5 REST API /api/*"]
    JOB["Deadline reminder job<br/>(every 15 min)"]
  end
  DB[("MongoDB Atlas<br/>Mongoose 9")]
  AI["Google Gemini API<br/>(optional, server only)"]

  SPA -- "HTTPS, cookies + X-CSRF-Token" --> API
  SPA -- "HTML / JS / CSS" --> STATIC
  API --> DB
  JOB --> DB
  API -- "question + subject name only<br/>(PII removed)" --> AI
```

One server serves both the built React app and the API, so the session cookie is first-party (no cross-site cookie problems).

## 2. Request pipeline (backend layers)

```mermaid
flowchart TB
  R["HTTP request"] --> H["helmet (security headers, CSP)"]
  H --> C["CORS (CLIENT_ORIGIN only)"]
  C --> J["express.json (100 kB limit) + cookie-parser"]
  J --> RL["Rate limits (API ceiling, login, password, AI)"]
  RL --> CSRF["CSRF double-submit check (POST/PUT/PATCH/DELETE)"]
  CSRF --> RT["Router /api/..."]
  RT --> AUTH["requireAuth: verify JWT cookie,<br/>reload user from DB, block disabled,<br/>force password change"]
  AUTH --> ROLE["requireRole(student | teacher | admin)"]
  ROLE --> VAL["validate (zod .strict())"]
  VAL --> CTRL["Controller"]
  CTRL --> SVC["Services: accessService (scope checks),<br/>analytics, attendance, at-risk, notifications,<br/>report card PDF, AI, audit"]
  SVC --> M["Mongoose models"]
  CTRL --> ERR["errorHandler: { success:false, error } (no stack traces)"]
```

## 3. Data model (main collections)

```mermaid
erDiagram
  USER ||--o{ ENROLLMENT : student_in
  CLASSGROUP ||--o{ ENROLLMENT : has
  USER ||--o{ TEACHINGASSIGNMENT : teaches
  CLASSGROUP ||--o{ TEACHINGASSIGNMENT : taught_in
  SUBJECT ||--o{ TEACHINGASSIGNMENT : taught_as
  CLASSGROUP ||--o{ ASSESSMENT : tested_by
  SUBJECT ||--o{ ASSESSMENT : covers
  ASSESSMENT ||--o{ ASSESSMENTRESULT : has
  USER ||--o{ ASSESSMENTRESULT : scores
  CLASSGROUP ||--o{ ASSIGNMENT : gets
  ASSIGNMENT ||--o{ SUBMISSION : receives
  USER ||--o{ SUBMISSION : hands_in
  CLASSGROUP ||--o{ ATTENDANCERECORD : per_session
  USER ||--o{ NOTIFICATION : receives
  CLASSGROUP ||--o{ ANNOUNCEMENT : gets
  USER ||--o{ STUDYTASK : plans
  USER ||--o{ AIQUESTION : asks
  USER ||--o{ AUDITLOG : acts

  USER {
    string name
    string email UK
    string role
    string status
    bool mustChangePassword
  }
  SUBJECT {
    string code UK
    array topics
  }
  TEACHINGASSIGNMENT {
    id teacher
    id class
    id subject
  }
  ASSIGNMENT {
    string status
    date dueAt
    string kind
    array targetStudents
  }
  NOTIFICATION {
    id user
    string type
    string key
    date readAt
  }
```

AI questions are deleted automatically after 90 days (TTL index). `TeachingAssignment (teacher, class, subject)` is the teacher's permission scope: every teacher query is filtered through it.

## 4. Sign-in and CSRF sequence

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant D as MongoDB
  B->>A: POST /api/auth/login {email, password}
  A->>D: find user (+passwordHash)
  A->>A: bcrypt.compare, status active?
  A-->>B: Set-Cookie std_session (httpOnly JWT, 8h) + std_csrf
  B->>A: PUT /api/... (cookie + X-CSRF-Token = std_csrf)
  A->>A: CSRF match? verify JWT
  A->>D: reload user (role, status) every request
  A-->>B: { success: true, data }
```

## 5. Deadline reminders (final milestone)

```mermaid
flowchart LR
  T1["Server start + every DEADLINE_SWEEP_MINUTES"] --> S["sweepDeadlineReminders()"]
  T2["Teacher publishes / moves due date"] --> O["remindForAssignment(id)"]
  T3["Student loads notifications"] --> E["ensureDeadlineReminders(student)"]
  S & O & E --> Q["Published work due in next 48 h<br/>audience minus submitted<br/>minus students who opted out"]
  Q --> I["insertMany, key = deadline:&lt;assignmentId&gt;"]
  I --> U[("unique index (user, key)<br/>duplicates rejected")]
```

## 6. Frontend structure

```mermaid
flowchart TB
  MAIN["main.jsx: BrowserRouter + AuthProvider"] --> APP["App.jsx routes"]
  APP --> LOGIN["LoginPage (eager)"]
  APP --> PR["ProtectedRoute(role)"]
  PR --> SHELL["AppShell: top bar, bell count, role menu"]
  SHELL --> SUS["Suspense"]
  SUS --> PAGES["Lazy pages: student/*, teacher/*, admin/*, shared/*"]
  PAGES --> HOOK["useApi hook"] --> CLIENT["api/client.js (fetch + CSRF header)"]
  PAGES --> UI["components/ui, charts (Recharts, loaded only on chart pages)"]
```
