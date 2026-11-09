# Deployment guide

Pick one option. **Option A (Docker Compose)** is the simplest.

## Option A — One server with Docker Compose
You need a Linux server (or any machine) with Docker and Docker Compose, about 2 GB RAM free (SQL Server needs it), and a domain name if you want HTTPS.

1. Copy the project to the server (`git clone https://github.com/<you>/hasad-exam-manager.git`).
2. Create your settings file and edit it:
   ```bash
   cp .env.example .env
   nano .env          # set a strong MSSQL_SA_PASSWORD and a long random JWT_KEY
   ```
   Generate a key with `openssl rand -base64 48`.
3. Start everything:
   ```bash
   docker compose up -d --build
   ```
4. Open `http://<server-ip>:8080`. **The first account you create is the administrator**, so do this yourself straight away.

The database lives in the `sqldata` Docker volume and survives restarts and rebuilds.

### Set up password-reset email
Without this, **Forgot password?** cannot send anything. In `.env` set:
```
APP_BASE_URL=https://exam.example.com     # your public address - used inside the reset link
EMAIL_HOST=smtp.yourprovider.com
EMAIL_PORT=587
EMAIL_SSL=true
EMAIL_USER=...
EMAIL_PASSWORD=...
EMAIL_FROM=Hasad <no-reply@yourdomain.com>
```
Any SMTP provider works. Then `docker compose up -d --build`. Test it by requesting a reset for your own account; if nothing arrives, `docker compose logs api` shows why.

### Add HTTPS
Put a reverse proxy in front that gets free certificates. With **Caddy** (installed on the server) a one-line config is enough:
```
exam.example.com {
    reverse_proxy localhost:8080
}
```
Point your domain's DNS at the server first. Then set `HTTP_PORT=8080` as is, and close port 8080 to the internet in your firewall so only 80/443 are open.

### Update to a new version
```bash
git pull
docker compose up -d --build
```

### Back up the database
```bash
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "<your SA password>" \
  -Q "BACKUP DATABASE ExamManagerDb TO DISK='/var/opt/mssql/backup.bak' WITH INIT"
docker compose cp db:/var/opt/mssql/backup.bak ./backup.bak
```
Do this on a schedule and store copies off the server.

### Troubleshooting
- Swagger is off in Docker (it only runs in Development). Use the app itself, or `curl http://localhost:8080/api/..`.
- `docker compose logs api` shows start-up errors. "Database not ready" lines for the first minute are normal.
- SQL Server refuses weak passwords; the container then stops. Use a strong one.
- On Apple Silicon Macs the SQL Server image runs under emulation and is slow; use Azure SQL or a Linux/Windows server instead.

## Option B — Azure
| Part | Azure service |
|---|---|
| Database | Azure SQL Database (any small tier) |
| API | App Service (Linux, .NET 8) |
| Web app | Static Web Apps (or Storage static website + CDN) |

1. **Database:** create an Azure SQL database. Allow Azure services in its firewall. Copy the ADO.NET connection string.
2. **API:** publish `api/` to App Service (`dotnet publish -c Release`, or connect the GitHub repository for automatic deploys). In *Configuration → Application settings* add:
   | Name | Value |
   |---|---|
   | `ConnectionStrings__Default` | your Azure SQL connection string |
   | `Jwt__Key` | long random string |
   | `Cors__Origins__0` | your web app address, e.g. `https://exam.example.com` |
   | `Seed__Demo` | `false` |
   | `App__BaseUrl` | your web app address, used in password-reset links |
   | `Email__Host`, `Email__Port`, `Email__User`, `Email__Password`, `Email__From` | your SMTP provider |

   Check `https://<api-name>.azurewebsites.net/health` returns `ok`.
3. **Web app:** in `ui/src/environments/environment.prod.ts` set `apiUrl` to `'https://<api-name>.azurewebsites.net/api'`. Then:
   ```bash
   cd ui
   npm install
   npm run build -- --configuration production
   ```
   Upload the contents of `ui/dist/exam-manager-ui/browser` to the host. Configure a fallback so unknown paths serve `index.html` (Static Web Apps: a `navigationFallback` rule).

Other hosts work the same way: any service that runs a .NET 8 app and any static file host, plus SQL Server.

## Production checklist
- [ ] Strong, unique `Jwt__Key` and SQL password (not the examples)
- [ ] HTTPS on, port 8080 not exposed publicly
- [ ] `Seed__Demo` is `false`
- [ ] You created the first (administrator) account yourself
- [ ] Automated database backups, and you have tested a restore
- [ ] `Cors__Origins` lists only your real web address (when API and web app are on different domains)
- [ ] Password-reset email works (request a reset for your own account)
- [ ] `.env` is not in Git
