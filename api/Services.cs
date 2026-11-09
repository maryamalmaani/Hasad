using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Net;
using System.Net.Mail;
using System.Text;
using System.Text.Json;
using ExamManager.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace ExamManager.Api;

public class TokenService
{
    private readonly IConfiguration _cfg;
    public TokenService(IConfiguration cfg) => _cfg = cfg;

    public AuthResponse Issue(Models.User u)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_cfg["Jwt:Key"]!));
        var claims = new List<Claim>
        {
            new("sub", u.Id.ToString()),
            new("name", u.FullName),
            new("email", u.Email),
            new("role", u.Role)
        };
        if (u.StudentId is not null) claims.Add(new Claim("studentId", u.StudentId.Value.ToString()));

        var token = new JwtSecurityToken(
            issuer: _cfg["Jwt:Issuer"],
            audience: _cfg["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(int.Parse(_cfg["Jwt:ExpiresMinutes"] ?? "480")),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token), u.FullName, u.Email, u.Role, u.StudentId);
    }
}

public static class StudentLinker
{
    /// Makes sure a student-role account has a matching row in the Students table.
    public static async Task EnsureAsync(AppDb db, Models.User user)
    {
        if (user.StudentId is not null) return;
        var s = await db.Students.FirstOrDefaultAsync(x => x.Email.ToLower() == user.Email);
        if (s is null)
        {
            s = new Student { Name = user.FullName, Email = user.Email };
            db.Students.Add(s);
            await db.SaveChangesAsync();
            s.RollNo = $"S{s.Id:D4}";
        }
        user.StudentId = s.Id;
        await db.SaveChangesAsync();
    }
}

public static class SeedData
{
    public static void Run(AppDb db)
    {
        if (db.Subjects.Any()) return;
        var math = new Subject { Name = "Mathematics" };
        var sci = new Subject { Name = "Science" };
        db.Subjects.AddRange(math, sci);
        db.SaveChanges();

        Question Q(int sid, string t, string a, string b, string c, string d, string k) =>
            new() { SubjectId = sid, Text = t, OptionA = a, OptionB = b, OptionC = c, OptionD = d, CorrectOption = k };

        db.Questions.AddRange(
            Q(math.Id, "What is 12 × 8?", "86", "96", "108", "94", "B"),
            Q(math.Id, "What is the square root of 144?", "14", "16", "12", "11", "C"),
            Q(math.Id, "What is 15% of 200?", "20", "25", "30", "35", "C"),
            Q(math.Id, "Solve: x + 9 = 21", "11", "12", "13", "10", "B"),
            Q(math.Id, "The angles of a triangle add up to…", "360°", "270°", "180°", "90°", "C"),
            Q(sci.Id, "Which gas do plants absorb?", "Oxygen", "Carbon dioxide", "Helium", "Nitrogen", "B"),
            Q(sci.Id, "Which planet is closest to the Sun?", "Venus", "Earth", "Mercury", "Mars", "C"),
            Q(sci.Id, "What is the chemical formula of water?", "H2O", "CO2", "O2", "NaCl", "A"),
            Q(sci.Id, "Which force pulls objects towards the Earth?", "Friction", "Magnetism", "Inertia", "Gravity", "D"),
            Q(sci.Id, "At sea level, water boils at…", "90 °C", "80 °C", "100 °C", "120 °C", "C"));

        db.Exams.AddRange(
            new Exam { Title = "Maths Quiz 1", SubjectId = math.Id, DurationMinutes = 10, QuestionCount = 5 },
            new Exam { Title = "Science Quiz 1", SubjectId = sci.Id, DurationMinutes = 10, QuestionCount = 5 });
        db.SaveChanges();
    }
}

/// Grades attempts. Used when a student submits, and by the background sweeper when time runs out.
public class AttemptService
{
    /// Extra seconds after the deadline in which a final submit from the browser is still accepted.
    public static readonly TimeSpan Grace = TimeSpan.FromSeconds(15);
    private readonly AppDb _db;
    public AttemptService(AppDb db) => _db = db;

    public static Dictionary<int, string?> ParseAnswers(string? json)
    {
        try { return JsonSerializer.Deserialize<Dictionary<int, string?>>(json ?? "{}") ?? new(); }
        catch { return new(); }
    }

    public async Task<ExamResult> FinalizeAsync(Attempt a, Dictionary<int, string?>? finalAnswers, bool auto)
    {
        if (a.Status != "InProgress")
            return await _db.Results.FirstAsync(r => r.AttemptId == a.Id);

        var now = DateTime.UtcNow;
        // Late submissions only count what was already saved.
        var answers = finalAnswers is not null && now <= a.EndsAt + Grace ? finalAnswers : ParseAnswers(a.AnswersJson);

        var ids = a.QuestionIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToList();
        var questions = await _db.Questions.Where(q => ids.Contains(q.Id)).ToListAsync();
        int score = 0, total = 0;
        foreach (var q in questions)
        {
            total += q.Marks;
            if (answers.TryGetValue(q.Id, out var given) &&
                string.Equals(given, q.CorrectOption, StringComparison.OrdinalIgnoreCase))
                score += q.Marks;
        }

        a.AnswersJson = JsonSerializer.Serialize(answers);
        a.Status = auto || now > a.EndsAt ? "AutoSubmitted" : "Submitted";
        a.SubmittedAt = now;
        var result = new ExamResult
        {
            ExamId = a.ExamId, StudentId = a.StudentId, AttemptId = a.Id,
            Score = score, Total = total, TakenAt = now
        };
        _db.Results.Add(result);
        await _db.SaveChangesAsync();
        return result;
    }
}

/// Auto-submits attempts whose time has run out, even if the student closed the browser.
public class AttemptSweeper : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<AttemptSweeper> _log;
    public AttemptSweeper(IServiceScopeFactory scopes, ILogger<AttemptSweeper> log) { _scopes = scopes; _log = log; }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        try { await Task.Delay(TimeSpan.FromSeconds(10), ct); } catch (OperationCanceledException) { return; }
        while (!ct.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                var svc = scope.ServiceProvider.GetRequiredService<AttemptService>();
                var cutoff = DateTime.UtcNow - AttemptService.Grace;
                var expired = await db.Attempts.Where(a => a.Status == "InProgress" && a.EndsAt < cutoff).ToListAsync(ct);
                foreach (var a in expired) await svc.FinalizeAsync(a, null, true);
                if (expired.Count > 0) _log.LogInformation("Auto-submitted {Count} expired attempt(s).", expired.Count);
            }
            catch (OperationCanceledException) { break; }
            catch (Exception ex) { _log.LogWarning(ex, "Attempt sweeper failed; will retry."); }

            try { await Task.Delay(TimeSpan.FromSeconds(30), ct); } catch (OperationCanceledException) { break; }
        }
    }
}

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string html);
}

/// Sends mail through any SMTP server (settings under "Email"). With no host configured nothing is sent.
public class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _cfg;
    private readonly ILogger<SmtpEmailSender> _log;
    public SmtpEmailSender(IConfiguration cfg, ILogger<SmtpEmailSender> log) { _cfg = cfg; _log = log; }

    public async Task SendAsync(string to, string subject, string html)
    {
        var host = _cfg["Email:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            _log.LogWarning("Email is not configured (Email:Host is empty), so '{Subject}' was not sent to {To}.", subject, to);
            return;
        }
        using var client = new SmtpClient(host, int.Parse(_cfg["Email:Port"] ?? "587"))
        {
            EnableSsl = bool.Parse(_cfg["Email:EnableSsl"] ?? "true")
        };
        var user = _cfg["Email:User"];
        if (!string.IsNullOrEmpty(user)) client.Credentials = new NetworkCredential(user, _cfg["Email:Password"]);

        using var msg = new MailMessage
        {
            From = new MailAddress(_cfg["Email:From"] ?? user ?? "no-reply@localhost"),
            Subject = subject, Body = html, IsBodyHtml = true
        };
        msg.To.Add(to);
        await client.SendMailAsync(msg);
    }
}

public static class EmailTemplates
{
    public static string PasswordReset(string name, string link)
    {
        var n = WebUtility.HtmlEncode(name);
        var l = WebUtility.HtmlEncode(link);
        return $@"<div style=""font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;color:#1f2b25"">
<h2 style=""color:#0b3d2e"">Hasad | حصاد</h2>
<p>Hello {n},</p>
<p>We received a request to reset your password. The link below works for one hour.</p>
<p><a href=""{l}"" style=""background:#0b3d2e;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block"">Reset password</a></p>
<p style=""font-size:13px;color:#6a7468"">If you did not ask for this, ignore this email. Your password will not change.</p>
<hr style=""border:0;border-top:1px solid #e9e2d0;margin:24px 0"">
<div dir=""rtl"" style=""text-align:right"">
<p>مرحباً {n}،</p>
<p>تلقّينا طلباً لإعادة تعيين كلمة المرور. الرابط التالي صالح لمدة ساعة واحدة.</p>
<p><a href=""{l}"">إعادة تعيين كلمة المرور</a></p>
<p style=""font-size:13px;color:#6a7468"">إذا لم تطلب ذلك فتجاهل هذه الرسالة؛ لن تتغير كلمة مرورك.</p>
</div></div>";
    }
}

/// Works out which subjects the signed-in person may see:
/// Admin = all, Teacher = the ones they own, Student = the ones they are enrolled in.
public class ScopeService
{
    private readonly AppDb _db;
    private readonly IHttpContextAccessor _http;
    private List<int>? _ids;

    public ScopeService(AppDb db, IHttpContextAccessor http) { _db = db; _http = http; }

    private ClaimsPrincipal U => _http.HttpContext!.User;
    public bool IsAdmin => U.IsInRole(Roles.Admin);
    public bool IsTeacher => U.IsInRole(Roles.Teacher);
    public bool IsStudent => U.IsInRole(Roles.Student);
    public int UserId => int.TryParse(U.FindFirstValue("sub"), out var id) ? id : 0;
    public int? StudentId => int.TryParse(U.FindFirstValue("studentId"), out var sid) ? sid : null;

    public async Task<List<int>> SubjectIdsAsync()
    {
        if (_ids is not null) return _ids;
        if (IsAdmin)
            _ids = await _db.Subjects.Select(s => s.Id).ToListAsync();
        else if (IsTeacher)
        {
            var uid = UserId;
            _ids = await _db.Subjects.Where(s => s.OwnerId == uid).Select(s => s.Id).ToListAsync();
        }
        else if (IsStudent && StudentId is int stu)
            _ids = await _db.Enrollments.Where(e => e.StudentId == stu).Select(e => e.SubjectId).ToListAsync();
        else
            _ids = new List<int>();
        return _ids;
    }

    public async Task<bool> CanSeeSubjectAsync(int subjectId) => (await SubjectIdsAsync()).Contains(subjectId);
}
