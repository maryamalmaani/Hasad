<p align="center"><img src="ui/src/assets/brand/logo-stacked-color.png" alt="Hasad حصاد" width="180"></p>

# Hasad (حصاد) — Exam Manager

*Sow knowledge. Reap results. — نزرع المعرفة، ونحصد النتائج*

A full-stack exam platform: **ASP.NET Core 8 Web API** + **SQL Server** + **Angular 17**, in English and Arabic (RTL).

## Features
- **Three roles** — Administrator, Teacher, Student — each sees only what they need
- **Dashboard** with live stats, score distribution, 7-day activity and recent results
- **Students, Subjects** and a **question bank** (multiple choice, marks per question, search and paging)
- **Exams** — choose exact questions or draw random ones, set duration and see total marks
- **Student exam** — server-controlled timer, answers autosaved, resume after refresh, auto-submit when time ends, review after submitting
- **Auto-grading** on the server, with results and **reports** (charts, filters, **PDF export**)
- **Account page** — edit profile, change password, switch language
- **Admin user management** — promote or remove accounts
- JWT login / sign-up with **forgot / reset password by email**, English ⇄ Arabic with full right-to-left layout

## Roles at a glance
| | Admin | Teacher | Student |
|---|:-:|:-:|:-:|
| Dashboard | school-wide | school-wide | own results |
| Students | add / edit / delete | add / edit | — |
| Subjects | add / edit / delete | add / edit | — |
| Questions | add / edit / delete | add / edit / delete | — |
| Exams | create / edit / delete | create / edit / delete | take |
| Reports | all results | all results | own results |
| Users | manage roles, delete | — | — |

**Each teacher sees only their own subjects** (and the questions, exams and results that belong to them). **Each student sees only the subjects they are enrolled in.** A teacher enrolls students on the Subjects page; the Administrator can assign a subject to any teacher.

The **first account** that signs up becomes Administrator. Everyone after joins as a plain **User** with no access (no student record is created). An Administrator then sets their role in **Users** — Student, Teacher or Administrator. Setting Student also creates the student record.

## Quick start (development)
Needs: .NET 8 SDK, Node.js 20, SQL Server (LocalDB on Windows, or Docker).

```bash
# 1) API  ->  http://localhost:5000/swagger
cd api
dotnet run

# 2) Angular app  ->  http://localhost:4200   (second terminal)
cd ui
npm install
npm start
```
Edit the connection string in `api/appsettings.json`. Tables are created automatically on first start, and demo data is added when `Seed:Demo` is `true`.

Also works in **Visual Studio 2022** (open `ExamManager.sln`, choose the "API + UI" startup profile) and **VS Code** (Ctrl+Shift+B).

SQL Server in Docker, if you need one:
```bash
docker run -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='YourStrong!Pass1' -p 1433:1433 -d mcr.microsoft.com/mssql/server:2022-latest
# Server=localhost,1433;Database=ExamManagerDb;User Id=sa;Password=YourStrong!Pass1;TrustServerCertificate=True
```

## Forgot password and email
Users click **Forgot password?** on the sign-in page and get an email with a link that works for one hour.

- **Testing without email:** leave `Email:Host` empty. In Development the API prints a line starting with `DEV ONLY - password reset link` in its console; open that link in the browser.
- **Real email:** fill in the `Email` section of `api/appsettings.json` (or the `EMAIL_*` values in `.env` for Docker) with any SMTP provider, and set `App:BaseUrl` (`APP_BASE_URL`) to your site's public address so the link points to the right place. Example for Gmail: host `smtp.gmail.com`, port `587`, SSL `true`, your address as user, and an *App password* (needs 2-step verification) as the password.

## Run everything with Docker
```bash
cp .env.example .env        # then edit the password and JWT key
docker compose up -d --build
# open http://localhost:8080
```
See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for hosting on a server or Azure.

## Project structure
```
api/    ASP.NET Core Web API (controllers, EF Core models, JWT auth)
ui/     Angular app (pages, i18n, brand assets)
docs/   BRD, FSD, deployment guide
.github/workflows/ci.yml   build checks on every push
```

## Documentation
- [Business Requirements (BRD)](docs/BRD.md)
- [Functional Specification (FSD)](docs/FSD.md)
- [Deployment guide](docs/DEPLOYMENT.md)

## Publish to GitHub
```bash
git init
git add .
git commit -m "Initial commit: Hasad Exam Manager"
git branch -M main
git remote add origin https://github.com/<your-username>/hasad-exam-manager.git
git push -u origin main
```
Create the empty repository on github.com first (no README, no .gitignore). After your first `npm install`, commit `ui/package-lock.json` too. Never commit `.env` — it is already in `.gitignore`.

## Security notes
Change `Jwt:Key` (or set `Jwt__Key`) and use a strong SQL password before going live, and serve the site over HTTPS. Set `Seed:Demo` to `false` in production. Sign-in is rate-limited, inputs are validated on the server, and Swagger is only enabled in Development.

## License
MIT — see [LICENSE](LICENSE).
