# Viva questions and answers – BMS PUBLIC SCHOOL portal

Short, honest answers you can say in your own words. File names point to where each answer can be shown in the code.

## A. Project overview
1. **What does your project do?**
   It is a MERN web portal where teachers record topic-wise marks, attendance and assignments, and students see their own performance, study plans, remedial work and an AI doubt assistant. An admin manages student accounts.
2. **Who are the users and what can each do?**
   Students (own data only), teachers (only their assigned sections + subject), admin (student accounts only: view, add, enable/disable, reset password).
3. **Why MERN?**
   One language (JavaScript) end to end, JSON from database to browser, a big ecosystem, and free hosting (Render + Atlas) for a demo.
4. **Is the data real?**
   No. Only synthetic demo data (`server/scripts/courseData.js`). Real student data would need written institutional permission.

## B. Architecture
5. **Explain the architecture.**
   React SPA → HTTPS → Express REST API (routes → middleware → controllers → services) → Mongoose → MongoDB. In production one Express server also serves the built React app, so cookies are first-party. See `docs/architecture.md`.
6. **Why put logic in services instead of controllers?**
   Controllers handle HTTP; services (analytics, access, notifications, PDF) are reusable and unit-testable on their own.
7. **What is lazy loading and why did you add it?**
   Each page's code is downloaded only when it is first opened (`React.lazy` + `Suspense` in `App.jsx`/`AppShell.jsx`). First-load JavaScript fell from 374 kB to 282 kB, and the chart library loads only on pages with charts.
8. **Why one server instead of Vercel + Render?**
   Different domains make the session cookie "third-party", which browsers block. Same-origin avoids that and keeps CSRF handling simple.

## C. Database
9. **Main collections?**
   users, classes, subjects (topics embedded), enrollments, teachingassignments, assessments, assessmentresults, assignments, submissions, attendancerecords, notifications, announcements, studytasks, aiquestions, auditlogs.
10. **Why embed topics in Subject?**
    The topic list is short and fixed, and always read with the subject. Results reference topic ids.
11. **Why one attendance document per class session instead of one per student per day?**
    Far fewer documents (900 for the seed instead of about 38,000 per-student rows), atomic save of a whole register, and an index on `entries.student` still makes "my attendance" fast.
12. **How do you stop duplicates?**
    Unique indexes: email, (assessment, student), (assignment, student), (class, subject, date), (teacher, class, subject), and (user, key) for notifications.
13. **What is a TTL index?**
    MongoDB deletes documents automatically after a time; AI questions are deleted after 90 days.

## D. Security
14. **How is the password stored?**
    bcrypt hash with cost 12; the hash is never sent to the client (`select:false`).
15. **Where is the session kept and why not localStorage?**
    A signed JWT in an httpOnly cookie, so JavaScript (and an XSS attack) cannot read it.
16. **What is CSRF and how do you prevent it?**
    A malicious site making the browser send a request with our cookie. We use a double-submit token: the `std_csrf` cookie value must also be sent in the `X-CSRF-Token` header (`middleware/csrf.js`), which another site cannot read.
17. **How do you stop a teacher seeing another teacher's class?**
    Every teacher query is checked against their TeachingAssignment rows in `accessService.js`; otherwise 403. Tests try it (`permissions.test.js`).
18. **What if a student changes the id in the URL?**
    The server checks `canAccessStudent`; students can only read their own id → 403.
19. **How do you prevent NoSQL injection?**
    zod `.strict()` validation plus Mongoose `sanitizeFilter`, which rejects `$` operators in user input.
20. **What happens when an admin disables a student?**
    The user is reloaded from the database on every request, so the next request fails at once; marks are kept.
21. **Is the Gemini API key safe?**
    It stays in `server/.env` on the server only; the browser never sees it, and it is sent to Google in a request header. Only the question and subject name are sent, with emails and phone numbers removed.

## E. Features and calculations
22. **How is topic percentage calculated?**
    Σ marks obtained in the topic ÷ Σ max marks for that topic × 100, across all assessments; absences are skipped, not counted as zero.
23. **Why label a topic only after 2 assessments?**
    So one bad test never labels a student.
24. **What makes a student "at risk"?**
    Any of: overall below 40% (after 2+ assessments), a 15-point drop, attendance below 75% (after 3+ classes), or 2+ missed assignments. Severity points sort the list (`atRiskService.js`).
25. **How is attendance % calculated?**
    (present + late) ÷ classes marked × 100.
26. **How do deadline reminders work?**
    A background sweep (start-up, then every 15 minutes) finds published work due within 48 hours and reminds each student in its audience who has not submitted. Publishing or moving a deadline also triggers it. The key `deadline:<assignmentId>` + unique index prevents duplicates (`services/notificationService.js`, `jobs/deadlineReminders.js`).
27. **How does the unread count stay correct?**
    It is counted from the database (`readAt: null`) and the top bar refreshes it on every page change, every 60 s and right after "mark as read".
28. **How is "late" decided?**
    When reading: submitted after `dueAt`. So moving the deadline updates it automatically.
29. **How is the report card generated?**
    On the server with pdfkit, in memory, sent with `no-store`. A teacher's copy contains only their own subject (least privilege).
30. **What does remedial learning do?**
    Groups students below 40% by topic, suggests an assignment, and the teacher approves it for chosen students only; students see it privately with before/after topic %.

## F. Testing and quality
31. **How did you test?**
    Vitest + Supertest + mongodb-memory-server for the API (200 tests), Vitest + React Testing Library for the UI (68 tests), plus a production-build click-through with Playwright and an axe-core accessibility scan.
32. **Why an in-memory MongoDB for tests?**
    Each run starts from the same known data, needs no installed database, and never touches real data.
33. **What did the accessibility review find?**
    A small colour-contrast failure on mint chips and tables cut off on phones; both fixed, re-scan shows 0 violations (`docs/accessibility-review.md`).

## G. Deployment and limits
34. **How is it deployed?**
    GitHub → MongoDB Atlas free cluster → Render web service running `npm start` with `NODE_ENV=production` (`docs/deployment.md`).
35. **Limitations?**
    Demo data only, single institution/year, no file uploads or CSV import, in-app notifications only, Render free tier sleeps (slow first request), AI needs your own key.
36. **Why isn't teacher management in the admin page?**
    A scope decision: the admin handles student accounts only; teachers, sections and subjects are provisioned with the scripts, which keeps the admin's power small (least privilege).
37. **How does the date-wise attendance history work without duplicating data?**
    Each register (`AttendanceRecord`) already stores its real date. `GET /api/attendance/me/history` finds the registers that contain the signed-in student, returns only that student's entry from each (date, subject, status), newest first, with optional subject / month / date filters. It is read-only and uses the same records as the percentages, so the totals always match.
38. **What would you add next?**
    File uploads with virus scanning, CSV import, email notifications, multi-year support, and a shared rate-limit store for scaling.
