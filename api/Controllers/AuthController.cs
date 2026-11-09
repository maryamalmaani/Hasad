using System.Security.Cryptography;
using System.Text;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using AppUser = ExamManager.Api.Models.User;

namespace ExamManager.Api.Controllers;

[ApiController]
[EnableRateLimiting("auth")]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private static readonly PasswordHasher<AppUser> Hasher = new();
    private readonly AppDb _db;
    private readonly TokenService _tokens;
    private readonly IEmailSender _email;
    private readonly IConfiguration _cfg;
    private readonly IHostEnvironment _env;
    private readonly ILogger<AuthController> _log;

    public AuthController(AppDb db, TokenService tokens, IEmailSender email, IConfiguration cfg,
        IHostEnvironment env, ILogger<AuthController> log)
    { _db = db; _tokens = tokens; _email = email; _cfg = cfg; _env = env; _log = log; }

    // The very first account becomes Admin. Everyone after joins as a plain "User" with no access:
    // an Admin then assigns Student or Teacher on the Users page (Student also creates the student record).
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { code = "email_exists", message = "An account with this email already exists." });

        var isFirst = !await _db.Users.AnyAsync();
        var user = new AppUser
        {
            FullName = dto.FullName.Trim(),
            Email = email,
            Role = isFirst ? Roles.Admin : Roles.User
        };
        user.PasswordHash = Hasher.HashPassword(user, dto.Password);
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        if (user.Role == Roles.Student) await StudentLinker.EnsureAsync(_db, user);
        return Ok(_tokens.Issue(user));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user is null ||
            Hasher.VerifyHashedPassword(user, user.PasswordHash, dto.Password) == PasswordVerificationResult.Failed)
            return Unauthorized(new { code = "invalid_credentials", message = "Incorrect email or password." });

        if (user.Role == Roles.Student) await StudentLinker.EnsureAsync(_db, user);
        return Ok(_tokens.Issue(user));
    }

    // Always answers "sent" so nobody can use this to find out which emails have accounts.
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotDto dto)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user is not null)
        {
            var tooSoon = await _db.PasswordResets.AnyAsync(r => r.UserId == user.Id && r.CreatedAt > DateTime.UtcNow.AddMinutes(-1));
            if (!tooSoon)
            {
                var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
                _db.PasswordResets.Add(new PasswordReset
                {
                    UserId = user.Id, TokenHash = HashToken(token), ExpiresAt = DateTime.UtcNow.AddHours(1)
                });
                await _db.SaveChangesAsync();

                var baseUrl = (_cfg["App:BaseUrl"] ?? "http://localhost:4200").TrimEnd('/');
                var link = $"{baseUrl}/reset-password?token={token}&email={Uri.EscapeDataString(user.Email)}";
                if (_env.IsDevelopment())
                    _log.LogWarning("DEV ONLY - password reset link for {Email}: {Link}", user.Email, link);
                try
                {
                    await _email.SendAsync(user.Email, "Reset your Hasad password | إعادة تعيين كلمة المرور",
                        EmailTemplates.PasswordReset(user.FullName, link));
                }
                catch (Exception ex) { _log.LogError(ex, "Could not send the password reset email to {Email}", user.Email); }
            }
        }
        return Ok(new { sent = true });
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetDto dto)
    {
        var invalid = BadRequest(new { code = "invalid_token", message = "This reset link is invalid or has expired." });
        var email = dto.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user is null) return invalid;

        var hash = HashToken(dto.Token);
        var reset = await _db.PasswordResets.FirstOrDefaultAsync(r =>
            r.UserId == user.Id && r.TokenHash == hash && r.UsedAt == null && r.ExpiresAt > DateTime.UtcNow);
        if (reset is null) return invalid;

        user.PasswordHash = Hasher.HashPassword(user, dto.NewPassword);
        // The link works once; also cancel any other open links for this account.
        foreach (var r in await _db.PasswordResets.Where(r => r.UserId == user.Id && r.UsedAt == null).ToListAsync())
            r.UsedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static string HashToken(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
