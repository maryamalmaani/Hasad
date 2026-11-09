# Business Requirements Document (BRD)
**Product:** Hasad (حصاد) — Exam Manager  
**Version:** 1.0  **Status:** Draft for review

## 1. Purpose
This document describes why Hasad is needed, who it serves, and what the business expects it to achieve. Technical detail is in the [Functional Specification](FSD.md).

## 2. Background and problem statement
Schools, training centres and teachers often run exams on paper or in loose spreadsheets. This causes:
- hours of manual marking, with human error;
- no single place to store questions for reuse;
- results that are slow to collect and hard to compare across exams or students;
- no clear control over who can see or change what.

## 3. Business objectives
| ID | Objective | How success is measured |
|---|---|---|
| BO-1 | Remove manual marking | 100% of multiple-choice exams graded automatically at submission |
| BO-2 | Build a reusable question bank | Questions stored once and reused across exams |
| BO-3 | Give instant, trustworthy results | Student sees their score immediately; staff see reports without compiling them |
| BO-4 | Protect exam integrity and privacy | Students never see answers or other students' results |
| BO-5 | Serve Arabic- and English-speaking users | Whole interface available in both languages, including right-to-left layout |

## 4. Scope
**In scope:** user accounts and roles; student, subject, question and exam management; timed online exams with random question selection; automatic grading; dashboard and reports; account self-service; English/Arabic interface; hosting on a standard server.

**Out of scope (version 1):** essay or file-upload questions; manual marking; proctoring or anti-cheating tools; email notifications; payment; mobile apps (the website works on phones); import from other systems.

## 5. Stakeholders
| Stakeholder | Interest |
|---|---|
| Administrator (school/centre manager) | Controls the system and its users; sees school-wide results |
| Teacher | Builds subjects, questions and exams; reviews results |
| Student | Takes exams, sees own results |
| IT / hosting owner | Needs simple, secure deployment and backups |

## 6. User roles
- **Administrator** — full access, including user management and deleting students and subjects.
- **Teacher** — manages students, subjects, questions and exams; views all reports.
- **Student** — takes exams and views only their own results.

The first person to register becomes the Administrator. Everyone else registers as a plain **User** with no access; the Administrator then assigns the Student or Teacher role.

## 7. Business requirements
| ID | Requirement | Priority |
|---|---|---|
| BR-01 | Users can create an account and sign in securely | Must |
| BR-02 | The system supports three roles with different permissions | Must |
| BR-03 | Staff can maintain a list of students | Must |
| BR-04 | Staff can maintain a list of subjects | Must |
| BR-05 | Staff can maintain a bank of multiple-choice questions per subject | Must |
| BR-06 | Staff can define exams (subject, duration, number of questions) | Must |
| BR-07 | Students can take a timed exam; questions are drawn at random | Must |
| BR-08 | Exams are graded automatically and the result stored | Must |
| BR-09 | Staff can view results per exam and per student, and print a report | Must |
| BR-10 | Students can view their own results only | Must |
| BR-11 | A dashboard shows key statistics at a glance | Should |
| BR-12 | Users can edit their profile and change their password | Should |
| BR-13 | Administrators can change user roles and remove accounts | Should |
| BR-14 | The interface is available in English and Arabic (RTL) | Should |
| BR-15 | The system can be deployed with a single command and run on a standard server | Should |
| BR-16 | The question bank can be searched and paged | Should |
| BR-17 | Each question has marks, and staff can choose exactly which questions an exam uses | Should |
| BR-18 | Answers are saved as students work; exams resume after a refresh and are submitted automatically when time ends | Must |
| BR-19 | Staff and students can export their results report as a PDF | Should |
| BR-20 | A user who forgets their password can reset it themselves through a secure emailed link | Must |
| BR-21 | Each teacher sees and manages only their own subjects (with their questions, exams and results); each student sees only the subjects they are enrolled in | Must |

## 8. Business rules
1. The pass mark is **50%** of the marks available.
2. Correct answers are never sent to a student's browser.
3. Only an Administrator can delete students, subjects and user accounts.
4. A student's exam result is always recorded against their own student record.
5. Users cannot change or delete their own role or account from the Users screen.
7. A subject belongs to one teacher. Teachers cannot see other teachers' subjects, questions, exams or results; students see only exams of subjects they are enrolled in.
6. A new sign-up has no access and no student record until an Administrator assigns a role.

## 9. Assumptions and constraints
- Users have a modern web browser and internet or intranet access.
- Exams are multiple choice with exactly one correct answer.
- The system runs on ASP.NET Core 8, SQL Server and Angular.
- Deployment is by the organisation's own IT or a cloud provider.

## 10. Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Weak JWT secret or SQL password in production | Account takeover | Deployment guide requires strong secrets; secrets kept out of the repository |
| Students look up answers elsewhere | Exam integrity | Out of scope for v1; consider proctoring and attempt limits later |
| Data loss | Loss of results | Regular database backups (see deployment guide) |
| Students share one account or open the exam on two devices | Exam integrity | The server owns the clock and keeps one open attempt per student per exam |

## 11. Success criteria
- A teacher can go from empty system to a live exam in under 15 minutes.
- A student can sign up, take an exam and see the result without help.
- Staff can produce a printable results report in under one minute.
- All screens read correctly in both English and Arabic.

## 12. Possible future enhancements
Limit attempts per student, question categories and difficulty, import questions from Excel, email notifications, certificates, exam scheduling windows.
