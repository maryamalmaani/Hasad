using System.Security.Claims;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using AppUser = ExamManager.Api.Models.User;

namespace ExamManager.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class AccountController : ControllerBase
{
    private static readonly PasswordHasher<AppUser> Hasher = new();
    private readonly AppDb _db;
    private readonly TokenService _tokens;

    public AccountController(AppDb db, TokenService tokens) { _db = db; _tokens = tokens; }

    private int CurrentId => int.Parse(User.FindFirstValue("sub")!);

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == CurrentId);
        if (u is null) return Unauthorized();
        string? rollNo = null;
        if (u.StudentId is not null)
            rollNo = (await _db.Students.AsNoTracking().FirstOrDefaultAsync(s => s.Id == u.StudentId))?.RollNo;
        return Ok(new { u.Id, u.FullName, u.Email, u.Role, u.StudentId, rollNo, u.CreatedAt });
    }

    // Returns a fresh token because the name/email claims may have changed.
    [HttpPut]
    public async Task<IActionResult> UpdateProfile(ProfileDto dto)
    {
        var u = await _db.Users.FirstOrDefaultAsync(x => x.Id == CurrentId);
        if (u is null) return Unauthorized();

        var email = dto.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(x => x.Email == email && x.Id != u.Id))
            return Conflict(new { code = "email_exists", message = "An account with this email already exists." });

        u.FullName = dto.FullName.Trim();
        u.Email = email;
        if (u.StudentId is not null)
        {
            var s = await _db.Students.FindAsync(u.StudentId);
            if (s is not null) { s.Name = u.FullName; s.Email = u.Email; }
        }
        await _db.SaveChangesAsync();
        return Ok(_tokens.Issue(u));
    }

    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordDto dto)
    {
        var u = await _db.Users.FirstOrDefaultAsync(x => x.Id == CurrentId);
        if (u is null) return Unauthorized();
        if (Hasher.VerifyHashedPassword(u, u.PasswordHash, dto.CurrentPassword) == PasswordVerificationResult.Failed)
            return BadRequest(new { code = "wrong_password", message = "Your current password is incorrect." });

        u.PasswordHash = Hasher.HashPassword(u, dto.NewPassword);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
