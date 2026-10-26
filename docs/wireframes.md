# Wireframes (Milestone 2)

Low-fidelity sketches: boxes and labels only. They show **what goes where**, not final colours.
Every number on a real screen will come from the database. Where data is missing, the screen shows an empty state such as *"No assessment data available yet."*

Legend: `[ Button ]`, `( input )`, `▸ link`, `▓▓▓` chart, `| table |`

---

## 1. Login
```
+--------------------------------------+
|  Student–Teacher Dashboard           |
|  Sign in                             |
|  Use the account your college gave   |
|                                      |
|  Email     ( name@college.edu     )  |
|  Password  ( ••••••••             )  |
|  [          Sign in             ]    |
|                                      |
|  ! error message appears here        |
+--------------------------------------+
```
No "Register as teacher" option. Teacher accounts are created by an admin.

## 2. App shell (all signed-in pages)
```
+------------------------------------------------------------+
| [Menu]  Student–Teacher Dashboard          Priya (Student) |
+--------------+---------------------------------------------+
| ▸ Dashboard  |  Page title                                 |
| ▸ My marks   |  short description                          |
| ▸ Assignments|                                             |
| ▸ AI tutor   |  ...page content...                         |
|              |                                             |
| [Sign out]   |                                             |
+--------------+---------------------------------------------+
On phones, the side menu hides behind [Menu].
```

## 3. Student dashboard
```
+--------------------------+  +--------------------------+
| Overall summary          |  | Upcoming deadlines       |
| 68% across 6 assessments |  | • Physics worksheet  2d  |
| (Σobtained ÷ Σmax)       |  | • Maths set 3        5d  |
+--------------------------+  +--------------------------+
+--------------------------+  +--------------------------+
| Subject performance      |  | Topics to practise       |
| Maths    ▓▓▓▓▓▓▓░░ 72%   |  | Needs support: Integrals |
| Physics  ▓▓▓▓▓░░░░ 55%   |  |   (2 assessments)        |
| [view as table]          |  | Needs improvement: Optics|
+--------------------------+  +--------------------------+
[ Ask the AI doubt assistant ]
```

## 4. Teacher dashboard
```
Filter: (Class ▾) (Subject ▾)
+----------------+ +----------------+ +-------------------+
| Students: 42   | | Classes: 2     | | Due this week: 1  |
+----------------+ +----------------+ +-------------------+
+---------------------------------+ +----------------------+
| Topics needing attention        | | May benefit from     |
| Integrals   avg 48% (38 stud.)  | | support              |
| Optics      avg 56%             | | • Student A (3 asmt) |
+---------------------------------+ +----------------------+
| Recent assessments | date | avg | submitted |
```

## 5. Enter marks (teacher)
```
Class (▾)  Subject (▾)  Assessment ( Unit test 2 )  Date ( )
Max marks per topic:  Algebra (10)  Geometry (10)  Total: 20

| Roll | Name      | Algebra /10 | Geometry /10 | Total | Absent |
| 01   | Student A | ( 7 )       | ( 3 )        | 10    | [ ]    |
| 02   | Student B | ( 12 ) ✗ cannot exceed 10              |
[ Save marks ]   [ Import CSV ]  (CSV preview shows bad rows first)
```

## 6. Topic analytics
```
Student or Class view  ·  Subject (▾)
| Topic     | Obtained | Possible | %   | Assessments | Status              |
| Algebra   | 27       | 30       | 90% | 3           | Strong              |
| Geometry  | 11       | 20       | 55% | 2           | Needs improvement   |
| Integrals | 4        | 10       | 40% | 1 (limited) | Needs support       |
Line chart: % over time (only shown with 2+ assessments)
Thresholds: 75 / 50 (provisional, teacher-approved)
```

## 7. Assignments
```
Teacher:  [ + New assignment ]
| Title             | Class | Due     | Status    | Submitted |
| Physics worksheet | 3-A   | 2 Dec   | Published | 18 / 42   |

Student:
| Title             | Subject | Due    | My status     |
| Physics worksheet | Physics | 2 Dec  | Not submitted |
→ open: instructions, ( text answer ) or ( link ), [ Submit ]
```

## 8. AI doubt assistant
```
Subject (▾ Maths)
+-----------------------------------------------------+
| You: Why is the derivative of sin x equal to cos x? |
| AI (AI-generated, check important facts): ...       |
+-----------------------------------------------------+
( Type your question...                     ) [ Ask ]
Errors: "The assistant is not configured yet" / "Too many requests, try again in a minute"
```
