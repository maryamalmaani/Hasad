using System.Security.Claims;
using System.Text.Json;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamManager.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin,Teacher,Student")]
[Route("api/[controller]")]
public class AttemptsController : ControllerBase
{
    private readonly AppDb _db;
    private readonly AttemptService _svc;
    private readonly ScopeService _scope;
    public AttemptsController(AppDb db, AttemptService svc, ScopeService scope) { _db = db; _svc = svc; _scope = scope; }

    // Students may only touch their own attempts; a teacher only attempts of exams in their own subjects; admin any.
    private async Task<bool> CanAccess(Attempt a)
    {
        if (User.IsInRole(Roles.Student))
            return int.TryParse(User.FindFirstValue("studentId"), out var sid) && sid == a.StudentId;
        if (User.IsInRole(Roles.Admin)) return true;
        var exam = await _db.Exams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == a.ExamId);
        return exam is not null && await _scope.CanSeeSubjectAsync(exam.SubjectId);
    }

    // Autosave while the student works.
    [HttpPut("{id:int}/answers")]
    public async Task<IActionResult> Save(int id, AnswersDto dto)
    {
        var a = await _db.Attempts.FindAsync(id);
        if (a is null) return NotFound();
        if (!await CanAccess(a)) return Forbid();
        if (a.Status != "InProgress") return Conflict(new { code = "already_submitted" });
        if (DateTime.UtcNow > a.EndsAt + AttemptService.Grace)
        {
            await _svc.FinalizeAsync(a, null, true);
            return Conflict(new { code = "time_up" });
        }
        a.AnswersJson = JsonSerializer.Serialize(dto.Answers);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // Submit (safe to call twice: the second call returns the same result).
    [HttpPost("{id:int}/submit")]
    public async Task<ActionResult<ExamResult>> Submit(int id, AnswersDto dto)
    {
        var a = await _db.Attempts.FindAsync(id);
        if (a is null) return NotFound();
        if (!await CanAccess(a)) return Forbid();
        if (a.Status != "InProgress")
        {
            var existing = await _db.Results.AsNoTracking().FirstOrDefaultAsync(r => r.AttemptId == id);
            if (existing is null) return NotFound();
            return existing;
        }
        return await _svc.FinalizeAsync(a, dto.Answers, false);
    }

    // After submitting: every question with the chosen and the correct answer.
    [HttpGet("{id:int}/review")]
    public async Task<IActionResult> Review(int id)
    {
        var a = await _db.Attempts.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (a is null) return NotFound();
        if (!await CanAccess(a)) return Forbid();
        if (a.Status == "InProgress") return Conflict(new { code = "not_submitted" });

        var exam = await _db.Exams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == a.ExamId);
        var result = await _db.Results.AsNoTracking().FirstOrDefaultAsync(r => r.AttemptId == id);
        var answers = AttemptService.ParseAnswers(a.AnswersJson);
        var ids = a.QuestionIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToList();
        var qs = await _db.Questions.AsNoTracking().Where(q => ids.Contains(q.Id)).ToListAsync();

        var items = new List<object>();
        foreach (var qid in ids)
        {
            var q = qs.FirstOrDefault(x => x.Id == qid);
            if (q is null) continue;
            answers.TryGetValue(q.Id, out var selected);
            items.Add(new
            {
                questionId = q.Id, q.Text, q.OptionA, q.OptionB, q.OptionC, q.OptionD,
                q.CorrectOption, selected, q.Marks,
                isCorrect = string.Equals(selected, q.CorrectOption, StringComparison.OrdinalIgnoreCase)
            });
        }
        return Ok(new { exam = exam?.Title, score = result?.Score ?? 0, total = result?.Total ?? 0, status = a.Status, items });
    }
}
