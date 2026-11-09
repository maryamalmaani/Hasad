using System.Security.Claims;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamManager.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin,Teacher,Student")]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly AppDb _db;
    private readonly ScopeService _scope;
    public DashboardController(AppDb db, ScopeService scope) { _db = db; _scope = scope; }

    // Staff get school-wide numbers; students get their own.
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var isStudent = User.IsInRole(Roles.Student);
        var isTeacher = User.IsInRole(Roles.Teacher);
        var subjectIds = await _scope.SubjectIdsAsync();
        var query = _db.Results.AsNoTracking().AsQueryable();
        if (isStudent)
        {
            if (int.TryParse(User.FindFirstValue("studentId"), out var own))
                query = query.Where(r => r.StudentId == own);
            else
                query = query.Where(r => false);
        }
        else if (isTeacher)   // only results of exams in the teacher's own subjects
        {
            var examIds = await _db.Exams.Where(e => subjectIds.Contains(e.SubjectId)).Select(e => e.Id).ToListAsync();
            query = query.Where(r => examIds.Contains(r.ExamId));
        }
        var results = await query.ToListAsync();
        var students = await _db.Students.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name);
        var exams = await _db.Exams.AsNoTracking().ToDictionaryAsync(e => e.Id, e => e.Title);

        double Pct(ExamResult r) => r.Total == 0 ? 0 : 100.0 * r.Score / r.Total;
        var pcts = results.Select(Pct).ToList();
        var today = DateTime.UtcNow.Date;

        var last7 = Enumerable.Range(0, 7).Select(i => today.AddDays(i - 6))
            .Select(d => new { date = d.ToString("yyyy-MM-dd"), count = results.Count(r => r.TakenAt.Date == d) })
            .ToList();

        var distribution = new[]
        {
            pcts.Count(p => p < 40),
            pcts.Count(p => p >= 40 && p < 60),
            pcts.Count(p => p >= 60 && p < 80),
            pcts.Count(p => p >= 80)
        };

        var recent = results.OrderByDescending(r => r.TakenAt).Take(6).Select(r => new
        {
            r.Id,
            student = students.TryGetValue(r.StudentId, out var sn) ? sn : "—",
            exam = exams.TryGetValue(r.ExamId, out var en) ? en : "—",
            r.Score, r.Total,
            percent = Math.Round(Pct(r), 1),
            passed = r.Total > 0 && r.Score * 2 >= r.Total,
            r.TakenAt
        }).ToList();

        object? counts = null, topExams = null;
        if (isTeacher)
        {
            counts = new
            {
                students = await _db.Enrollments.Where(e => subjectIds.Contains(e.SubjectId)).Select(e => e.StudentId).Distinct().CountAsync(),
                subjects = subjectIds.Count,
                questions = await _db.Questions.CountAsync(q => subjectIds.Contains(q.SubjectId)),
                exams = await _db.Exams.CountAsync(e => subjectIds.Contains(e.SubjectId)),
                users = (int?)null
            };
        }
        else if (!isStudent)
        {
            counts = new
            {
                students = await _db.Students.CountAsync(),
                subjects = await _db.Subjects.CountAsync(),
                questions = await _db.Questions.CountAsync(),
                exams = await _db.Exams.CountAsync(),
                users = User.IsInRole(Roles.Admin) ? await _db.Users.CountAsync() : (int?)null
            };
        }
        if (!isStudent)
        {
            topExams = results.GroupBy(r => r.ExamId).Select(g => new
            {
                exam = exams.TryGetValue(g.Key, out var t) ? t : "—",
                attempts = g.Count(),
                average = Math.Round(g.Average(Pct), 1)
            }).OrderByDescending(x => x.attempts).Take(5).ToList();
        }

        return Ok(new
        {
            attempts = results.Count,
            average = pcts.Count == 0 ? 0 : Math.Round(pcts.Average(), 1),
            best = pcts.Count == 0 ? 0 : Math.Round(pcts.Max(), 1),
            passed = pcts.Count(p => p >= 50),
            passRate = pcts.Count == 0 ? 0 : Math.Round(100.0 * pcts.Count(p => p >= 50) / pcts.Count, 1),
            distribution, last7, recent, counts, topExams
        });
    }
}
