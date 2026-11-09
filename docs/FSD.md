# Functional Specification Document (FSD)
**Product:** Hasad (حصاد) — Exam Manager  
**Version:** 1.0  Related: [BRD](BRD.md)

## 1. System overview
Hasad is a single-page web application backed by a REST API.

| Layer | Technology |
|---|---|
| Frontend | Angular 17 (standalone components), plain CSS design system |
| Backend | ASP.NET Core 8 Web API, Entity Framework Core |
| Database | Microsoft SQL Server |
| Authentication | JWT bearer tokens; passwords hashed with ASP.NET Core Identity's `PasswordHasher` |
| Hosting | Docker Compose (SQL Server + API + nginx), or any host that runs these parts |

```
Browser (Angular)  ──HTTPS──►  nginx / static host  ──/api──►  ASP.NET Core API  ──►  SQL Server
```

## 2. Roles and permissions
| Capability | Admin | Teacher | Student |
|---|:-:|:-:|:-:|
| View dashboard | school-wide | school-wide | own results |
| View students | ✓ | ✓ | — |
| Add / edit students | ✓ | ✓ | — |
| Delete students | ✓ | — | — |
| View subjects | all | **own subjects** | **enrolled subjects** (names only) |
| Add / edit subjects | ✓ | ✓ (own) | — |
| Enroll students in a subject | ✓ | ✓ (own subjects) | — |
| Assign a subject to a teacher | ✓ | — | — |
| Delete subjects | ✓ | — | — |
| View / add / edit / delete questions | all | own subjects only | — |
| View exams | all | own subjects only | enrolled subjects only |
| Create / edit / delete exams | ✓ | own subjects only | — |
| Take an exam | ✓ (for any student) | ✓ (for any student) | ✓ (as self) |
| Reports: summary and results | all | exams of own subjects | — |
| Reports: own results | — | — | ✓ |
| Manage users (role change, delete) | ✓ | — | — |
| Edit own profile, change password | ✓ | ✓ | ✓ |

A person with role **User** (just signed up, not yet assigned) can only sign in, see a "waiting for a role" message, and use the account page. Permissions are enforced **on the server**. The interface also hides what a role cannot use, but that is for convenience, not security.

## 3. Functional requirements

### 3.1 Registration and sign-in (BR-01, BR-02)
| ID | Specification |
|---|---|
| FR-AUTH-01 | Sign-up requires full name (≥ 2 chars), a valid email and a password, confirmed twice in the form. The password must be at least 8 characters and contain a letter and a number; the form shows a live checklist and strength bar and keeps the button disabled until every rule is met. The API enforces the same rule. |
| FR-AUTH-02 | Email is stored in lower case and must be unique. A duplicate returns code `email_exists`. |
| FR-AUTH-03 | The first account created gets role **Admin**; all later accounts get role **User**, which has no access to the app except the account page. |
| FR-AUTH-04 | When an Admin sets an account's role to **Student**, it is linked to a row in the Students table (matched by email, or created with roll number `S` + 4-digit id). No student record exists before that. |
| FR-AUTH-05 | Sign-in with a wrong email or password returns code `invalid_credentials` without saying which part was wrong. |
| FR-AUTH-06 | A successful sign-in or sign-up returns a JWT (default lifetime 8 hours) containing id, name, email, role and, for students, the student id. |
| FR-AUTH-07 | If the API returns 401 for an expired or invalid token, the app signs the user out and shows the login page. |
| FR-AUTH-08 | Pages the user's role cannot use redirect to the dashboard. |
| FR-AUTH-09 | **Forgot password:** the sign-in page links to a form where the user enters their email. The API always answers "sent", whether or not an account exists, so it cannot be used to discover registered emails. |
| FR-AUTH-10 | If the account exists, the API creates a random one-time token, stores **only its SHA-256 hash** with a one-hour expiry, and emails a link `<App:BaseUrl>/reset-password?token=…&email=…` (English and Arabic text). A second request within one minute is ignored. |
| FR-AUTH-11 | **Reset password:** the link opens a page where the user enters a new password (same rule and live checklist as sign-up). The API accepts it only if the token matches, has not expired and has not been used; otherwise it returns `invalid_token` and the page offers to request a new link. |
| FR-AUTH-12 | A successful reset changes the password, marks the token used and cancels any other open links for that account. The user then signs in with the new password. |
| FR-AUTH-13 | If no SMTP server is configured, no email is sent and a warning is logged. In Development only, the reset link is also written to the API console so the flow can be tested without email. |

### 3.2 Dashboard (BR-11)
| ID | Specification |
|---|---|
| FR-DASH-01 | Staff see counts (an Admin school-wide, a Teacher for their own subjects only) of students, subjects, questions and exams (and users, for Admin), plus exams taken, average score and pass rate. |
| FR-DASH-02 | Students see exams taken, average score, best score and exams passed — for their own results only. |
| FR-DASH-03 | Both see a score distribution (0–39, 40–59, 60–79, 80–100%), results for the last 7 days, and the 6 most recent results. |
| FR-DASH-04 | Staff also see the 5 most-taken exams with attempts and average. |

### 3.3 Students, subjects, questions (BR-03 to BR-05)
| ID | Specification |
|---|---|
| FR-STU-01 | Student fields: name, roll number, email. List, add, edit, delete (Admin only). |
| FR-SUB-01 | Subject fields: name and owner (a teacher). List, add, edit; delete is Admin only. |
| FR-QST-01 | Question fields: subject, text, options A–D, correct option (A/B/C/D), marks (1–100, default 1). |
| FR-QST-02 | The question list can be filtered by subject. |
| FR-QST-04 | The question bank has text search (question and options) and server-side paging, 10 per page. |
| FR-QST-03 | Students cannot call any endpoint that returns questions with answers. |
| FR-ALL-01 | Deleting always asks for confirmation. |

### 3.3a Subject ownership and enrollment (BR-21)
| ID | Specification |
|---|---|
| FR-SCOPE-01 | Every subject has an **owner** (a teacher). A teacher who creates a subject owns it automatically; only an Admin can assign or change the owner (dropdown on the Subjects page). A subject with no owner is visible to Admins only. |
| FR-SCOPE-02 | Students are **enrolled** in subjects. A teacher (for their own subjects) or an Admin ticks the students on the Subjects page ("Enroll students"). |
| FR-SCOPE-03 | **Visibility rule applied by the server to every request:** Admin sees all subjects; a Teacher sees only subjects they own; a Student sees only subjects they are enrolled in. |
| FR-SCOPE-04 | Questions and exams follow their subject: a teacher can list, create, edit, delete and pick questions only for exams and questions of their own subjects; a student sees and can start only exams of enrolled subjects. Requests for anything outside the person's subjects are refused (403). |
| FR-SCOPE-05 | Teachers see only the results and report figures (dashboard, summary, results table, exam review) of exams in their own subjects. Students see only their own results. |
| FR-SCOPE-06 | Teachers can see the school-wide student list (needed to enroll students) but not other teachers' subjects, questions, exams or results. |

### 3.4 Exams, taking an exam and evaluation (BR-06 to BR-08)
| ID | Specification |
|---|---|
| FR-EXM-01 | Exam fields: title, subject, duration in minutes, number of questions. |
| FR-EXM-02 | Staff can **choose specific questions** for an exam (from its subject). Total marks are shown. If none are chosen, the exam draws random questions from the subject, up to the configured number. |
| FR-EXM-03 | **Starting** an exam creates an *attempt* on the server. The server picks the questions, fixes the end time (start + duration) and returns the paper **without** correct answers. |
| FR-EXM-04 | If the student already has an unfinished attempt for that exam and time remains, starting again **resumes** it with the saved answers. |
| FR-EXM-05 | Answers are **autosaved** to the server shortly after each change. A browser refresh or a lost connection does not lose work. |
| FR-EXM-06 | The countdown is based on the server's clock. When it reaches zero the browser submits automatically. |
| FR-EXM-07 | The server also **auto-submits** any attempt that is past its end time (plus a 15-second grace period), using the last saved answers — even if the student closed the browser. Late final submissions after the grace period are ignored in favour of saved answers. |
| FR-EXM-08 | On submit the server adds up the marks of correctly answered questions, and stores a result (exam, student, marks obtained, marks available, time, attempt). Unanswered questions score zero. Submitting twice returns the same result. |
| FR-EXM-09 | Students always take exams as themselves; the student id comes from the token. Staff choose a student first. |
| FR-EXM-10 | The result screen shows percentage, passed / not passed (pass mark 50% of marks) and marks. |
| FR-EXM-11 | After submitting, the student sees a **review**: each question with their answer and the correct answer. |
| FR-EXM-12 | If the subject has no questions the exam cannot start and a message is shown. |

### 3.5 Reports (BR-09, BR-10)
| ID | Specification |
|---|---|
| FR-REP-01 | Staff see a per-exam summary: attempts, average, highest, lowest, pass rate. |
| FR-REP-02 | Staff see a results table filterable by exam and by student. |
| FR-REP-03 | Students see only their own results table; the server applies this filter regardless of the request. |
| FR-REP-04 | **Export PDF**: opens the browser's print dialog with a clean report layout (logo, title, date, active filters, charts and tables); the user chooses *Save as PDF*. Arabic and English both render correctly. |
| FR-REP-05 | Reports show a score distribution chart and per-exam average bars (staff) next to the tables. |

### 3.6 Account (BR-12)
| ID | Specification |
|---|---|
| FR-ACC-01 | The account page shows name, email, role, member-since date and, for students, roll number. |
| FR-ACC-02 | Users can change name and email (email stays unique). A student's linked record is updated too. A fresh token is issued. |
| FR-ACC-03 | Changing the password requires the current password (`wrong_password` if incorrect) and a new one that meets the password rule (8+ characters, a letter and a number) entered twice, with the same live checklist. |
| FR-ACC-04 | Users can switch language between English and Arabic. |

### 3.7 User management (BR-13)
| ID | Specification |
|---|---|
| FR-USR-01 | Admins see all accounts with role and join date. |
| FR-USR-02 | Admins can set a role: Admin, Teacher, Student or User (no access). Setting Student links a student record if none exists. |
| FR-USR-03 | Admins can delete accounts. The student record and past results are kept. |
| FR-USR-04 | An Admin cannot change or delete their own account here (`cannot_change_self`). |

### 3.8 Language and layout (BR-14)
| ID | Specification |
|---|---|
| FR-I18N-01 | All interface text, messages and dates are available in English and Arabic. |
| FR-I18N-02 | Choosing Arabic sets the page direction to right-to-left; layout (sidebar, tables, forms) mirrors. |
| FR-I18N-03 | The choice is remembered in the browser and available on the login, sign-up and account pages and in the sidebar. |
| FR-I18N-04 | Server errors carry a stable `code`; the app translates it. |
| FR-I18N-05 | Content users enter (names, questions) is shown as typed. |

## 4. REST API
All endpoints except `/api/auth/*` and `/health` require `Authorization: Bearer <token>`. Errors that the app translates return `{ "code": "...", "message": "..." }`.

| Method & path | Roles | Purpose |
|---|---|---|
| POST `/api/auth/register` | public | Create account; returns token |
| POST `/api/auth/login` | public | Sign in; returns token |
| POST `/api/auth/forgot-password` | public | Email a reset link (always answers `sent`) |
| POST `/api/auth/reset-password` | public | Set a new password with `{ email, token, newPassword }` |
| GET `/api/dashboard` | all | Role-aware statistics |
| GET/POST `/api/students`, PUT/DELETE `/api/students/{id}` | Admin, Teacher (delete: Admin) | Student list |
| GET/POST `/api/subjects`, PUT/DELETE `/api/subjects/{id}` | read: all (scoped to own / enrolled); write: staff; delete: Admin | Subject list |
| GET/PUT `/api/subjects/{id}/students` | Admin, Teacher (own subject) | Get / replace enrolled students |
| GET `/api/users/teachers` | Admin | Teachers and admins for the owner dropdown |
| GET/POST `/api/questions`, PUT/DELETE `/api/questions/{id}` | Admin, Teacher | Question bank |
| GET `/api/questions/search?q=&subjectId=&page=&pageSize=` | Admin, Teacher | Search + paging; returns `{ items, total, page, pageSize }` |
| GET `/api/questions/bySubject/{id}` | Admin, Teacher | All questions of a subject |
| GET/POST `/api/exams`, PUT/DELETE `/api/exams/{id}` | read: all; write/delete: staff | Exams |
| GET/PUT `/api/exams/{id}/questions` | Admin, Teacher | Get / replace the chosen questions (empty = random) |
| POST `/api/exams/{id}/start` | all | Start or resume an attempt; returns questions (no answers), end time, saved answers |
| PUT `/api/attempts/{id}/answers` | owner / staff | Autosave answers |
| POST `/api/attempts/{id}/submit` | owner / staff | Grade and store the result (idempotent) |
| GET `/api/attempts/{id}/review` | owner / staff | Answers vs correct answers after submitting |
| GET `/api/reports/results?examId=&studentId=` | all (students: own only) | Results |
| GET `/api/reports/summary` | Admin, Teacher | Per-exam summary |
| GET/PUT `/api/account`, POST `/api/account/password` | all | Profile and password |
| GET `/api/users`, PUT `/api/users/{id}/role`, DELETE `/api/users/{id}` | Admin | User management |
| GET `/health` | public | Health check for hosting |

## 5. Data model
| Table | Columns |
|---|---|
| Users | Id, FullName, Email (unique), PasswordHash, Role, StudentId (nullable), CreatedAt |
| PasswordResets | Id, UserId, TokenHash, ExpiresAt, UsedAt, CreatedAt |
| Students | Id, Name, RollNo, Email |
| Subjects | Id, Name, OwnerId (nullable) |
| Enrollments | SubjectId, StudentId (composite key) |
| Questions | Id, SubjectId, Text, OptionA–D, CorrectOption, Marks |
| Exams | Id, Title, SubjectId, DurationMinutes, QuestionCount |
| ExamQuestions | ExamId, QuestionId (composite key) — chosen questions; none = random |
| Attempts | Id, ExamId, StudentId, StartedAt, EndsAt, SubmittedAt, Status (InProgress / Submitted / AutoSubmitted), QuestionIds, AnswersJson |
| Results | Id, ExamId, StudentId, Score (marks obtained), Total (marks available), TakenAt, AttemptId |

Relationships are by id: Questions and Exams → Subject; ExamQuestions → Exam and Question; Attempts and Results → Exam and Student; Results → Attempt; Users → Student (students only). All dates are stored in UTC.

## 6. Screens
Login · Sign up · Dashboard · Students · Subjects · Questions · Exams · Take exam (start, in progress, result) · Reports · Users (Admin) · My account.

## 7. Non-functional requirements
| Area | Requirement |
|---|---|
| Security | Passwords hashed, never stored or returned. JWT signed with a secret from configuration (the API refuses to start with a key shorter than 32 characters). Server-side role checks on every endpoint. Sign-in / sign-up limited to 20 calls per minute per client. Swagger is available only in Development. HTTPS required in production. Secrets are provided by environment variables, not stored in the repository. |
| Validation | Every create/update is validated on the server (required fields, lengths, number ranges, answer letter A–D); the forms apply the same limits and show a clear message when the server rejects something. |
| Error handling | Unexpected server errors return a clean JSON error and are logged; the app shows a translated message. Exam answers are saved continuously. |
| Privacy | Students cannot read questions, answers, other students or other results. |
| Performance | Normal screens respond in under 1 second for up to several thousand records. Dashboard figures are computed on request. |
| Usability | Responsive layout for phones, tablets and desktops. Clear empty states and error messages. |
| Accessibility | Labelled form fields, keyboard-usable controls, visible focus, reduced-motion respected. |
| Compatibility | Current Chrome, Edge, Firefox and Safari. |
| Reliability | The API retries its database connection on start-up. `/health` endpoint for monitoring. |
| Maintainability | Build checks run on every push (GitHub Actions). |

## 8. Known limitations (version 1)
- There is no limit on attempts per student (a student can start a new attempt after finishing one).
- PDF export uses the browser's *Save as PDF*; there is no server-generated PDF.
- Questions are single-answer multiple choice only.
- If a chosen question is later deleted, attempts already started lose it (total marks shrink accordingly).
- The pass mark is fixed at 50%.
- After a password change or reset, sign-in tokens that were already issued stay valid until they expire (8 hours by default).
- Reset emails need an SMTP server (any provider); there is no built-in mail service.
- Database changes are applied at start-up (`EnsureCreated` plus patch scripts); for long-lived production use, adopt EF Core migrations.
