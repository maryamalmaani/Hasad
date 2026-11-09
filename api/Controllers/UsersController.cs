using System.Security.Claims;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamManager.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly AppDb _db;
    public UsersController(AppDb db) => _db = db;

    private int CurrentId => int.Parse(User.FindFirstValue("sub")!);

    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await _db.Users.AsNoTracking().OrderBy(u => u.CreatedAt)
            .Select(u => new { u.Id, u.FullName, u.Email, u.Role, u.StudentId, u.CreatedAt }).ToListAsync());

    // People who can own subjects (for the "teacher" dropdown on the Subjects page)
    [HttpGet("teachers")]
    public async Task<IActionResult> Teachers() =>
        Ok(await _db.Users.AsNoTracking().Where(u => u.Role == Roles.Teacher || u.Role == Roles.Admin)
            .OrderBy(u => u.FullName).Select(u => new { u.Id, u.FullName }).ToListAsync());

    [HttpPut("{id:int}/role")]
    public async Task<IActionResult> SetRole(int id, RoleDto dto)
    {
        if (!Roles.All.Contains(dto.Role)) return BadRequest(new { code = "bad_role" });
        if (id == CurrentId) return BadRequest(new { code = "cannot_change_self", message = "You cannot change your own role." });

        var u = await _db.Users.FindAsync(id);
        if (u is null) return NotFound();
        u.Role = dto.Role;
        await _db.SaveChangesAsync();
        if (u.Role == Roles.Student) await StudentLinker.EnsureAsync(_db, u);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (id == CurrentId) return BadRequest(new { code = "cannot_change_self", message = "You cannot delete your own account." });
        var u = await _db.Users.FindAsync(id);
        if (u is null) return NotFound();
        _db.Users.Remove(u);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
