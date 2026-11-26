---
title: "BMS PUBLIC SCHOOL – Learning & Progress Portal"
subtitle: "Final Project Report (MERN Stack)"
date: "November 2026"
---

**Team:** [TO FILL: Member 1 name, reg. no.] · [TO FILL: Member 2 name, reg. no.] · [TO FILL: Member 3 name, reg. no.]

**Guide:** [TO FILL] · **Department / Institution:** [TO FILL]

# Abstract
BMS PUBLIC SCHOOL is a full-stack web portal that connects teachers and students around academic progress. Teachers record topic-wise marks, attendance and assignments; the system turns these into analytics, at-risk alerts, remedial work, study plans and PDF report cards. Students see only their own data and can ask an AI doubt assistant that runs through the server. The system is built with MongoDB, Express, React and Node.js, enforces every permission on the server, and is covered by 268 automated tests. It runs on synthetic data only.

# 1. Introduction
## 1.1 Problem
In many schools, marks live in spreadsheets, students get a single total per test, and weak topics or falling attendance are noticed late. Students rarely know *which* topics to practise.

## 1.2 Objectives
1. Record marks per topic, attendance per session, and assignments with deadlines and feedback.
2. Give students a clear, private view of their performance by subject and topic.
3. Alert teachers early to students who need support, and help them assign remedial work.
4. Keep data secure: strict role- and class-scoped access, audit logs, no real student data.
5. Deliver a tested, deployable application with documentation.

## 1.3 Scope
Single institution, single academic year; roles: student, teacher, admin (student accounts only). Out of scope (deliberately skipped): file uploads, CSV bulk import, cloud migration beyond Render + Atlas.

# 2. Requirements
## 2.1 Functional
| Role | Requirements |
|---|---|
| Student | Sign in; dashboard; marks by subject/topic with trend; attendance % and date-wise attendance history with filters; assignments (submit note/link, see feedback); study plan and planner; remedial work; AI tutor; announcements; notifications; profile; report card PDF |
| Teacher | Dashboard; create assessments and enter topic marks; class analytics; assignments (draft → publish → close, evaluate); attendance registers; at-risk list; student detail + report card; remedial learning; announcements; notifications |
| Admin | Separate Admin Login button on the sign-in page (wording only; the server checks the real role). View, add, enable/disable students; reset student passwords (random password shown once). Server-generated student IDs and login IDs (`rahulsharma001@bmspc.ac.in`; login IDs only, not mailboxes) |

## 2.2 Non-functional
Security (OWASP Top 10), accessibility (WCAG 2.1 AA), responsive layout (phone to desktop), performance on a free host, maintainability (layered code, tests), privacy (synthetic data, AI data minimisation).

# 3. System design
## 3.1 Architecture
![System overview](diagrams/1-system-overview.png)

A React single-page app talks to an Express REST API over HTTPS. In production the same Express process serves the built React files, so the session cookie is first-party. The API is layered: routes → middleware (auth, role, CSRF, validation, rate limits) → controllers → services → Mongoose models.

![Request pipeline](diagrams/2-request-pipeline.png)

## 3.2 Database design
![Data model](diagrams/3-data-model.png)

Key decisions: topics are embedded in Subject (short, fixed list); `TeachingAssignment (teacher, class, subject)` is the teacher's permission scope; one AttendanceRecord per class session; unique indexes prevent duplicate results, submissions, registers and notifications; AI questions expire after 90 days (TTL).

## 3.3 Authentication
![Sign-in sequence](diagrams/4-sign-in-sequence.png)

## 3.4 Frontend
![Frontend structure](diagrams/6-frontend-structure.png)

React Router with role-protected layouts; each page is lazy-loaded; a `useApi` hook handles loading and error states; Recharts draws charts with text alternatives.

# 4. Implementation
## 4.1 Technology stack
MongoDB + Mongoose 9, Express 5, React 19 + Vite 8 + React Router, Node.js 22; bcryptjs, jsonwebtoken, zod, helmet, express-rate-limit; Recharts; pdfkit; Google Gemini API (optional). Tests: Vitest, Supertest, mongodb-memory-server, React Testing Library.

## 4.2 Key algorithms
- **Topic %** = Σ obtained ÷ Σ max × 100 across assessments; absences skipped; a level is assigned only after 2+ assessments.
- **Performance levels:** ≥ 80% Strong, 60–79.9% Satisfactory, 40–59.9% Needs improvement, < 40% Remedial (same thresholds on server and client, checked by a test).
- **Attendance %** = (present + late) ÷ sessions marked × 100.
- **Attendance history:** each register already stores its real date, so the student's dated list (date, subject, status, newest first) is read straight from the same registers. Nothing is copied or recalculated, and the row counts always equal the percentages' class counts.
- **At-risk score:** low marks 3, low attendance 3, falling trend 2, missed assignments 2; ≥ 5 high priority.
- **Deadline reminders:** a background sweep every 15 minutes (plus on publish / deadline change) reminds each student without a submission about work due in 48 hours; a unique `(user, key)` index guarantees one reminder per student per assignment.

![Deadline reminders](diagrams/5-deadline-reminders.png)

## 4.3 Milestones
| Milestone | Delivered |
|---|---|
| M1–M2 | Project skeleton, health check, wireframes, app shell, login UI |
| M3 | Models, seed data, JWT cookie auth with CSRF, role/class-scoped permissions |
| M4 | Assessments, topic-wise marks with audit log, analytics and charts |
| M5 | Assignments with draft/publish/close and late/missed status |
| M6 | AI doubt assistant (server-only, demo mode, redaction, limits) |
| Deployment | Express serves the React build; Render + Atlas guide |
| M8a | Attendance, at-risk alerts, study plan, PDF report card |
| M8b | Admin page for student accounts, forced password change |
| M9 | Redesign, remedial learning, notifications, announcements, study planner, AI tutor modes, profile, achievements |
| Final | Mongoose fixes, lazy loading, reliable deadline reminders, mobile tables, contrast fix, date-wise attendance history, full docs and reviews |

# 5. Security
Server-side authorisation on every route; bcrypt hashes; httpOnly SameSite cookies; CSRF double-submit tokens; zod strict validation and Mongoose `sanitizeFilter`; helmet headers with CSP; rate limits on login, password change, AI and the API; audit logs with before/after; least-privilege report cards; AI data minimisation. `npm audit` reports 0 vulnerabilities and no secrets are tracked in Git. Full findings: `docs/security-review.md`.

# 6. Testing and results
| Suite | Files | Tests | Result |
|---|---|---|---|
| Server (API, permissions, calculations, PDF, reminders, attendance history) | 17 | 200 | All pass |
| Client (pages, forms, navigation) | 11 | 68 | All pass |
| Production build (Vite) | – | – | Succeeds |
| Click-through, production build, seeded data | 22 signed-in pages × desktop + phone | – | No console errors, no failed API calls |
| Accessibility (axe-core, WCAG 2.1 AA) | 23 pages | – | 0 violations after fixes |

Live smoke test: a teacher publishes work due tomorrow → the student immediately has a "Due soon" reminder and a "New assignment" notification (unread count 0 → 2); the student submits → the teacher is notified; cross-role API calls return 403.

# 7. Screens
Captured from the production build with synthetic demo data (full set in `docs/screenshots/`).

![Login](screenshots/01-login.png)

![Student dashboard](screenshots/02-student-dashboard.png)

![Student – My marks](screenshots/03-student-marks.png)

![Teacher dashboard](screenshots/04-teacher-dashboard.png)

![Admin – Manage students](screenshots/06-admin-students.png)

![Student – Attendance History below the existing summary (filtered by subject and month)](screenshots/09-student-attendance-history.png)

![Phone view – At-risk students (table scrolls sideways)](screenshots/07-mobile-at-risk.png)

![Phone view – Attendance History](screenshots/10-mobile-attendance-history.png)

# 8. Limitations and future work
**Limitations:** synthetic data only; one institution and year; submissions are note/link only; no CSV import; in-app notifications only; Render's free tier sleeps (slow first request, reminder sweep pauses while asleep); the AI tutor needs a Gemini API key; in-memory rate limits.
**Future work:** file uploads with scanning, CSV import, email/SMS notifications, multi-year records, self-hosted font and stricter CSP, shared rate-limit store, full manual screen-reader testing.

# 9. Conclusion
The project meets its objectives: teachers get topic-level insight and early warnings, students get a private and actionable view of their progress, and the system enforces security and accessibility standards with an extensive automated test suite. It is ready for an academic demonstration on Render + Atlas with synthetic data.

# References
1. MongoDB & Mongoose documentation – mongodb.com/docs, mongoosejs.com
2. Express 5 documentation – expressjs.com
3. React 19 and React Router documentation – react.dev, reactrouter.com
4. OWASP Top 10 (2021) and ASVS – owasp.org
5. W3C Web Content Accessibility Guidelines (WCAG) 2.1 – w3.org/TR/WCAG21
6. Google Gemini API documentation – ai.google.dev
