using System.Security.Claims;
using ExamManager.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamManager.Api.Controllers;

// Admin + Teacher manage students; only Admin deletes.
public class StudentsController : CrudController<Student>
{
    public StudentsController(AppDb db) : base(db) { }
}

// Subjects are scoped: Admin sees all, a Teacher sees the subjects they own,
// a Student sees the subjects they are enrolled in.
public class SubjectsController : CrudController<Subject>
{
    private readonly ScopeService _scope;
    public SubjectsController(AppDb db, ScopeService scope) : base(db) { _scope = scope; }
    protected override string[] ReadRoles => Roles.Active;

    public override async Task<ActionResult<List<Subject>>> GetAll()
    {
        if (!Can(ReadRoles)) return Forbid();
        var ids = await _scope.SubjectIdsAsync();
        var list = await Db.Subjects.AsNoTracking().Where(s => ids.Contains(s.Id)).OrderBy(s => s.Name).ToListAsync();

        if (Can(Roles.Staff))   // owner name and student count are for staff only
        {
            var owners = await Db.Users.AsNoTracking()
                .Where(u => u.Role == Roles.Teacher || u.Role == Roles.Admin)
                .ToDictionaryAsync(u => u.Id, u => u.FullName);
            var counts = await Db.Enrollments.AsNoTracking().GroupBy(e => e.SubjectId)
                .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count);
            foreach (var s in list)
            {
                if (s.OwnerId is int o && owners.TryGetValue(o, out var name)) s.OwnerName = name;
                s.StudentCount = counts.TryGetValue(s.Id, out var c) ? c : 0;
            }
        }
        return list;
    }

    public override async Task<ActionResult<Subject>> Get(int id)
    {
        if (!Can(ReadRoles)) return Forbid();
        var s = await Db.Subjects.FindAsync(id);
        if (s is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(id)) return Forbid();
        return s;
    }

    public override async Task<ActionResult<Subject>> Create(Subject entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        entity.Id = 0;
        if (!_scope.IsAdmin) entity.OwnerId = _scope.UserId;   // a teacher always owns what they create
        Db.Subjects.Add(entity);
        await Db.SaveChangesAsync();
        return entity;
    }

    public override async Task<IActionResult> Update(int id, Subject entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        var existing = await Db.Subjects.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(id)) return Forbid();
        entity.Id = id;
        if (!_scope.IsAdmin) entity.OwnerId = existing.OwnerId;   // only an admin can hand a subject to another teacher
        Db.Entry(existing).CurrentValues.SetValues(entity);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    // Which students are enrolled in this subject
    [HttpGet("{id:int}/students")]
    public async Task<ActionResult<List<int>>> EnrolledStudents(int id)
    {
        if (!Can(Roles.Staff)) return Forbid();
        if (!await _scope.CanSeeSubjectAsync(id)) return Forbid();
        return await Db.Enrollments.Where(e => e.SubjectId == id).Select(e => e.StudentId).ToListAsync();
    }

    // Replace the list of enrolled students
    [HttpPut("{id:int}/students")]
    public async Task<IActionResult> SetStudents(int id, EnrollDto dto)
    {
        if (!Can(Roles.Staff)) return Forbid();
        if (!await _scope.CanSeeSubjectAsync(id)) return Forbid();
        var ids = dto.StudentIds.Distinct().ToList();
        var valid = await Db.Students.Where(s => ids.Contains(s.Id)).Select(s => s.Id).ToListAsync();
        Db.Enrollments.RemoveRange(Db.Enrollments.Where(e => e.SubjectId == id));
        Db.Enrollments.AddRange(valid.Select(sid => new Enrollment { SubjectId = id, StudentId = sid }));
        await Db.SaveChangesAsync();
        return NoContent();
    }
}

// Questions contain the answers, so students can never read them.
// A teacher only sees and edits questions that belong to their own subjects.
public class QuestionsController : CrudController<Question>
{
    private readonly ScopeService _scope;
    public QuestionsController(AppDb db, ScopeService scope) : base(db) { _scope = scope; }
    protected override string[] DeleteRoles => Roles.Staff;

    public override async Task<ActionResult<List<Question>>> GetAll()
    {
        if (!Can(ReadRoles)) return Forbid();
        var ids = await _scope.SubjectIdsAsync();
        return await Db.Questions.AsNoTracking().Where(q => ids.Contains(q.SubjectId)).ToListAsync();
    }

    public override async Task<ActionResult<Question>> Get(int id)
    {
        if (!Can(ReadRoles)) return Forbid();
        var q = await Db.Questions.FindAsync(id);
        if (q is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(q.SubjectId)) return Forbid();
        return q;
    }

    public override async Task<ActionResult<Question>> Create(Question entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        if (!await _scope.CanSeeSubjectAsync(entity.SubjectId)) return Forbid();   // also rejects unknown subjects
        entity.Id = 0;
        Db.Questions.Add(entity);
        await Db.SaveChangesAsync();
        return entity;
    }

    public override async Task<IActionResult> Update(int id, Question entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        var existing = await Db.Questions.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(existing.SubjectId) || !await _scope.CanSeeSubjectAsync(entity.SubjectId)) return Forbid();
        entity.Id = id;
        Db.Entry(existing).CurrentValues.SetValues(entity);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    public override async Task<IActionResult> Delete(int id)
    {
        if (!Can(DeleteRoles)) return Forbid();
        var existing = await Db.Questions.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(existing.SubjectId)) return Forbid();
        Db.Questions.Remove(existing);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("bySubject/{subjectId:int}")]
    public async Task<ActionResult<List<Question>>> BySubject(int subjectId)
    {
        if (!Can(ReadRoles)) return Forbid();
        if (!await _scope.CanSeeSubjectAsync(subjectId)) return Forbid();
        return await Db.Questions.AsNoTracking().Where(q => q.SubjectId == subjectId).ToListAsync();
    }

    // Search + paging for the question bank (only the person's own subjects)
    [HttpGet("search")]
    public async Task<IActionResult> Search(int? subjectId, string? q, int page = 1, int pageSize = 10)
    {
        if (!Can(ReadRoles)) return Forbid();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var ids = await _scope.SubjectIdsAsync();

        var query = Db.Questions.AsNoTracking().Where(x => ids.Contains(x.SubjectId));
        if (subjectId is > 0) query = query.Where(x => x.SubjectId == subjectId);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            query = query.Where(x => x.Text.Contains(term) || x.OptionA.Contains(term) || x.OptionB.Contains(term)
                                  || x.OptionC.Contains(term) || x.OptionD.Contains(term));
        }
        var total = await query.CountAsync();
        var items = await query.OrderByDescending(x => x.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new { items, total, page, pageSize });
    }
}

public class ExamsController : CrudController<Exam>
{
    private readonly AttemptService _attempts;
    private readonly ScopeService _scope;
    public ExamsController(AppDb db, AttemptService attempts, ScopeService scope) : base(db) { _attempts = attempts; _scope = scope; }
    protected override string[] ReadRoles => Roles.Active;
    protected override string[] DeleteRoles => Roles.Staff;

    // List the exams the person may see (their subjects only) with mode and total marks
    public override async Task<ActionResult<List<Exam>>> GetAll()
    {
        if (!Can(ReadRoles)) return Forbid();
        var ids = await _scope.SubjectIdsAsync();
        var exams = await Db.Exams.AsNoTracking().Where(e => ids.Contains(e.SubjectId)).ToListAsync();
        var picks = await Db.ExamQuestions.AsNoTracking().ToListAsync();
        var marks = await Db.Questions.AsNoTracking().ToDictionaryAsync(q => q.Id, q => q.Marks);
        foreach (var e in exams)
        {
            var mine = picks.Where(p => p.ExamId == e.Id).ToList();
            if (mine.Count == 0) continue;
            e.Fixed = true;
            e.QuestionCount = mine.Count;
            e.TotalMarks = mine.Sum(p => marks.TryGetValue(p.QuestionId, out var m) ? m : 0);
        }
        return exams;
    }

    public override async Task<ActionResult<Exam>> Get(int id)
    {
        if (!Can(ReadRoles)) return Forbid();
        var e = await Db.Exams.FindAsync(id);
        if (e is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(e.SubjectId)) return Forbid();
        return e;
    }

    public override async Task<ActionResult<Exam>> Create(Exam entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        if (!await _scope.CanSeeSubjectAsync(entity.SubjectId)) return Forbid();
        entity.Id = 0;
        Db.Exams.Add(entity);
        await Db.SaveChangesAsync();
        return entity;
    }

    public override async Task<IActionResult> Update(int id, Exam entity)
    {
        if (!Can(WriteRoles)) return Forbid();
        var existing = await Db.Exams.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(existing.SubjectId) || !await _scope.CanSeeSubjectAsync(entity.SubjectId)) return Forbid();
        entity.Id = id;
        Db.Entry(existing).CurrentValues.SetValues(entity);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    public override async Task<IActionResult> Delete(int id)
    {
        if (!Can(DeleteRoles)) return Forbid();
        var existing = await Db.Exams.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(existing.SubjectId)) return Forbid();
        Db.Exams.Remove(existing);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    // Which questions are picked for this exam (staff)
    [HttpGet("{id:int}/questions")]
    public async Task<ActionResult<List<int>>> Picked(int id)
    {
        if (!Can(WriteRoles)) return Forbid();
        var exam = await Db.Exams.FindAsync(id);
        if (exam is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(exam.SubjectId)) return Forbid();
        return await Db.ExamQuestions.Where(x => x.ExamId == id).Select(x => x.QuestionId).ToListAsync();
    }

    // Replace the picked questions. An empty list switches the exam back to random questions.
    [HttpPut("{id:int}/questions")]
    public async Task<IActionResult> SetQuestions(int id, PickDto dto)
    {
        if (!Can(WriteRoles)) return Forbid();
        var exam = await Db.Exams.FindAsync(id);
        if (exam is null) return NotFound();
        if (!await _scope.CanSeeSubjectAsync(exam.SubjectId)) return Forbid();

        var ids = dto.QuestionIds.Distinct().ToList();
        var valid = await Db.Questions.Where(q => ids.Contains(q.Id) && q.SubjectId == exam.SubjectId)
                                      .Select(q => q.Id).ToListAsync();
        Db.ExamQuestions.RemoveRange(Db.ExamQuestions.Where(x => x.ExamId == id));
        Db.ExamQuestions.AddRange(valid.Select(qid => new ExamQuestion { ExamId = id, QuestionId = qid }));
        if (valid.Count > 0) exam.QuestionCount = valid.Count;
        await Db.SaveChangesAsync();
        return NoContent();
    }

    // Start (or resume) an attempt. The server decides the questions and the end time.
    // Students can only start exams of subjects they are enrolled in; teachers only their own.
    [HttpPost("{id:int}/start")]
    public async Task<ActionResult<AttemptDto>> Start(int id, StartDto dto)
    {
        if (!Can(Roles.Active)) return Forbid();
        var exam = await Db.Exams.FindAsync(id);
        if (exam is null) return NotFound(new { code = "not_found" });
        if (!await _scope.CanSeeSubjectAsync(exam.SubjectId)) return Forbid();

        int studentId;
        if (User.IsInRole(Roles.Student))
        {
            if (!int.TryParse(User.FindFirstValue("studentId"), out studentId))
                return BadRequest(new { code = "no_student" });
        }
        else studentId = dto.StudentId;
        if (await Db.Students.FindAsync(studentId) is null) return NotFound(new { code = "no_student" });

        var open = await Db.Attempts.FirstOrDefaultAsync(a => a.ExamId == id && a.StudentId == studentId && a.Status == "InProgress");
        if (open is not null)
        {
            if (DateTime.UtcNow <= open.EndsAt) return await BuildDto(open, exam);   // resume where they left off
            await _attempts.FinalizeAsync(open, null, true);                           // it ran out: grade it, then start fresh
        }

        var pool = await Db.Questions.AsNoTracking().Where(q => q.SubjectId == exam.SubjectId).ToListAsync();
        var pickedIds = await Db.ExamQuestions.Where(x => x.ExamId == id).Select(x => x.QuestionId).ToListAsync();
        var chosen = pickedIds.Count > 0 ? pool.Where(q => pickedIds.Contains(q.Id)).ToList() : new List<Question>();
        chosen = chosen.Count > 0
            ? chosen.OrderBy(_ => Random.Shared.Next()).ToList()
            : pool.OrderBy(_ => Random.Shared.Next()).Take(exam.QuestionCount).ToList();
        if (chosen.Count == 0) return BadRequest(new { code = "no_questions" });

        var now = DateTime.UtcNow;
        var attempt = new Attempt
        {
            ExamId = id, StudentId = studentId, StartedAt = now,
            EndsAt = now.AddMinutes(exam.DurationMinutes),
            QuestionIds = string.Join(",", chosen.Select(q => q.Id))
        };
        Db.Attempts.Add(attempt);
        await Db.SaveChangesAsync();
        return await BuildDto(attempt, exam);
    }

    private async Task<AttemptDto> BuildDto(Attempt a, Exam exam)
    {
        var ids = a.QuestionIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToList();
        var qs = await Db.Questions.AsNoTracking().Where(q => ids.Contains(q.Id)).ToListAsync();
        var paper = ids.Select(i => qs.FirstOrDefault(q => q.Id == i)).Where(q => q is not null)
            .Select(q => new PaperQuestion(q!.Id, q.Text, q.OptionA, q.OptionB, q.OptionC, q.OptionD, q.Marks)).ToList();
        return new AttemptDto(a.Id, a.StartedAt, a.EndsAt, DateTime.UtcNow, exam.Id, exam.Title, exam.DurationMinutes,
            paper, AttemptService.ParseAnswers(a.AnswersJson));
    }
}

[ApiController]
[Authorize(Roles = "Admin,Teacher,Student")]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private readonly AppDb _db;
    private readonly ScopeService _scope;
    public ReportsController(AppDb db, ScopeService scope) { _db = db; _scope = scope; }

    // Admin: everything. Teacher: results of exams in their own subjects. Student: only their own results.
    [HttpGet("results")]
    public async Task<IActionResult> Results(int? examId, int? studentId)
    {
        if (User.IsInRole(Roles.Student))
        {
            if (!int.TryParse(User.FindFirstValue("studentId"), out var own)) return Ok(Array.Empty<object>());
            studentId = own;
        }
        var subjectIds = await _scope.SubjectIdsAsync();
        var restrict = _scope.IsTeacher;

        var q = from r in _db.Results.AsNoTracking()
                join s in _db.Students on r.StudentId equals s.Id
                join e in _db.Exams on r.ExamId equals e.Id
                where (examId == null || r.ExamId == examId) &&
                      (studentId == null || r.StudentId == studentId) &&
                      (!restrict || subjectIds.Contains(e.SubjectId))
                select new
                {
                    r.Id, Student = s.Name, s.RollNo, Exam = e.Title,
                    r.Score, r.Total, r.TakenAt
                };
        var rows = (await q.ToListAsync()).OrderByDescending(x => x.TakenAt);
        return Ok(rows.Select(x => new
        {
            x.Id, x.Student, x.RollNo, x.Exam, x.Score, x.Total, x.TakenAt,
            Percent = x.Total == 0 ? 0 : Math.Round(100.0 * x.Score / x.Total, 1),
            Passed = x.Total > 0 && x.Score * 2 >= x.Total   // pass mark 50%
        }));
    }

    // Per-exam summary (staff only; a teacher sees only their own exams)
    [HttpGet("summary")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> Summary()
    {
        var subjectIds = await _scope.SubjectIdsAsync();
        var restrict = _scope.IsTeacher;
        var exams = await _db.Exams.AsNoTracking().Where(e => !restrict || subjectIds.Contains(e.SubjectId)).ToListAsync();
        var examIds = exams.Select(e => e.Id).ToList();
        var results = await _db.Results.AsNoTracking().Where(r => examIds.Contains(r.ExamId)).ToListAsync();

        return Ok(exams.Select(e =>
        {
            var rs = results.Where(r => r.ExamId == e.Id && r.Total > 0)
                            .Select(r => 100.0 * r.Score / r.Total).ToList();
            return new
            {
                ExamId = e.Id, Exam = e.Title, Attempts = rs.Count,
                Average = rs.Count == 0 ? 0 : Math.Round(rs.Average(), 1),
                Highest = rs.Count == 0 ? 0 : Math.Round(rs.Max(), 1),
                Lowest = rs.Count == 0 ? 0 : Math.Round(rs.Min(), 1),
                PassRate = rs.Count == 0 ? 0 : Math.Round(100.0 * rs.Count(p => p >= 50) / rs.Count, 1)
            };
        }));
    }
}
