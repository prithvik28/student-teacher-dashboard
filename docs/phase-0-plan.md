# Phase 0 — Discovery & Planning (2026-10-26)

## Environment inspected (Hark sandbox, not the user's PC)
- Workspace: empty (no existing frontend/backend, no git repo).
- OS: Debian 13 (Linux, arm64). Node v22.23.3, npm 10.9.9, git 2.47.3.
- MongoDB server: NOT installed. Network to npm registry and fastdl.mongodb.org works → plan: mongodb-memory-server for tests/dev here; MongoDB Atlas or local MongoDB on the user's Windows machine.
- Latest versions seen on npm today: express 5.3.0, mongoose 9.11.4, react 19.3.1, vite 8.3.5 (needs Node ^20.19 or >=22.12), mongodb-memory-server 11.3.0. Compatibility to be re-verified at install.
- User's own machine: Windows (PowerShell) assumed from prompt; Node version unknown.

## Confirmed requirements
MERN; two roles (student, teacher) with backend-enforced, resource-scoped permissions; no public teacher signup; marks + topic-wise marks; aggregate % = Σobtained/Σmax×100; configurable provisional thresholds (75/50); student & teacher dashboards; charts with text alternatives; assignments; real AI via backend only; synthetic data only; .env + .env.example; tests; README; target end of Dec 2026.

## Assumptions (safe, reversible)
- A0 Sandbox note: mongodb-memory-server needs MONGOMS_DISTRO=ubuntu-22.04 on this arm64 Debian sandbox only; Windows needs nothing.
- A1 Single institution, single academic year in v1.
- A2 Accounts provisioned by seed script / admin CLI; an `admin` role exists only for provisioning, not a UI role.
- A3 Auth = JWT in httpOnly cookie (8h), SameSite=Lax, Secure in prod, + CSRF token header on mutating requests.
- A4 Topics embedded in Subject (small, bounded list).
- A5 Assignment submission v1 = text and/or link; no file uploads.
- A6 Frontend: React + Vite + React Router; plain CSS (CSS variables), no UI framework. Charts: Recharts.
- A7 Validation: zod on server; Mongoose `sanitizeFilter` + strict schemas against NoSQL injection (express-mongo-sanitize is unreliable on Express 5).
- A8 Tests: Vitest + Supertest + mongodb-memory-server (server); Vitest + React Testing Library (client).
- A9 Deploy target: Vercel/Netlify (client, proxying /api to backend so cookies stay first-party) + Render (server) + Atlas (DB). Verify free-tier terms in Phase 9.

## Decisions (2026-10-26)
- AI provider: **OpenAI** (official SDK, server only; model & pricing verified in Phase 7).
- Code delivery: **zip** downloads after each milestone (includes .git history; no node_modules / .env).
- Team: **group of 3** → README team table; recommend one shared GitHub repo + feature branches.

## Architecture
Browser (React SPA) → HTTPS /api → Express (routes → middleware[auth, role, scope, validate, rateLimit] → controllers → services) → Mongoose → MongoDB.
AI: Express service → provider SDK (key only on server). Analytics computed server-side (aggregation pipelines / services), never in the browser.

```
server/src/{config,models,routes,controllers,services,middleware,validators,utils}/ app.js server.js
server/tests/   server/scripts/seed.js
client/src/{api,components,layouts,pages/{student,teacher,auth},hooks,routes,styles}/
docs/  README.md  .gitignore
```

## Data model (v1)
- User {name, email(unique), passwordHash, role: student|teacher|admin, status: active|disabled, rollNo?}
- Class {name, academicYear}
- Enrollment {studentId, classId} unique(studentId,classId)
- Subject {code(unique), name, topics:[{_id, name}]}
- TeachingAssignment {teacherId, classId, subjectId} unique triple  ← teacher authorization scope
- Assessment {classId, subjectId, title, date, maxMarks>0, topicBreakdown:[{topicId, maxMarks}], createdBy}
- AssessmentResult {assessmentId, studentId, absent?, obtained, topicMarks:[{topicId, obtained}], updatedBy} unique(assessmentId,studentId)
- Assignment {classId, subjectId, title, description, dueAt, status: draft|published|closed, createdBy}
- Submission {assignmentId, studentId, text?, link?, submittedAt, feedback?, feedbackBy?} unique(assignmentId,studentId)
- ThresholdSetting {classId?, subjectId?, strong:75, needsImprovement:50, approvedBy?}
- AuditLog {actorId, action, entity, entityId, before, after, at}
- Later: CourseMaterial, Notification.

## Key API sketch
POST /api/auth/login · POST /api/auth/logout · GET /api/auth/me
GET /api/me/classes · GET /api/subjects/:id
GET/POST /api/assessments · PATCH /api/assessments/:id
PUT /api/assessments/:id/results (bulk upsert) · GET /api/assessments/:id/results
GET /api/analytics/me · GET /api/analytics/classes/:classId?subjectId=
GET/POST /api/assignments · PATCH /api/assignments/:id
POST /api/assignments/:id/submission · PATCH /api/submissions/:id/feedback
POST /api/ai/ask

## Roadmap
| M | Dates (2026) | Phase | Deliverable |
|---|---|---|---|
| M0 | Oct 26 | 0 | This plan |
| M1 | Oct 27–Nov 2 | 1 | Monorepo, Express /api/health, Mongo connect, React shell calling it, first tests, git |
| M2 | Nov 3–9 | 1–2 | Wireframes, app shell, nav, design tokens, login page UI |
| M3 | Nov 10–16 | 3–4 | Models, seed, login/logout, cookies+CSRF, role & scope middleware, isolation tests |
| M4 | Nov 17–30 | 5 | Assessments, marks entry, topic marks, analytics, charts, calc tests |
| M5 | Dec 1–7 | 6 | Assignments + text/link submissions + feedback |
| M6 | Dec 8–14 | 7 | AI stage 1–2 (+ basic stage 4) |
| M7 | Dec 15–21 | 8 | Integration, a11y, security review, CSV import if time |
| M8 | Dec 22–31 | 9–10 | Deploy prep, README, diagrams, report, viva Q&A |

## Risks
- Cross-site cookies (Vercel ↔ Render on different domains) get blocked → proxy /api through frontend host.
- Free tiers change (Render sleep/cold start, Atlas M0 limits, AI free tiers may use data for training) → verify in Phase 7/9.
- AI cost/abuse → per-user rate limits, max message size, server-side key.
- Privacy: real student data needs institutional permission; synthetic only.
- Beginner scope creep → P1 first; RAG/notifications only if on schedule.
- Sandbox ≠ user's Windows PC → document PowerShell steps; user must run locally too.
