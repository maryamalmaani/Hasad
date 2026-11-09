using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ExamManager.Api.Models;

public interface IEntity { int Id { get; set; } }

public class Student : IEntity
{
    public int Id { get; set; }
    [Required, StringLength(150)] public string Name { get; set; } = "";
    [Required, StringLength(40)] public string RollNo { get; set; } = "";
    [StringLength(256)] public string Email { get; set; } = "";
}

public class Subject : IEntity
{
    public int Id { get; set; }
    [Required, StringLength(120)] public string Name { get; set; } = "";
    public int? OwnerId { get; set; }                      // the teacher (user id) who owns this subject; null = unassigned (admin only)

    // Filled in by the API when listing subjects (not stored)
    [NotMapped] public string? OwnerName { get; set; }
    [NotMapped] public int StudentCount { get; set; }
}

/// A student taking a subject. Students only see the subjects they are enrolled in.
public class Enrollment
{
    public int SubjectId { get; set; }
    public int StudentId { get; set; }
}

public class Question : IEntity
{
    public int Id { get; set; }
    [Range(1, int.MaxValue)] public int SubjectId { get; set; }
    [Required, StringLength(1000)] public string Text { get; set; } = "";
    [Required, StringLength(300)] public string OptionA { get; set; } = "";
    [Required, StringLength(300)] public string OptionB { get; set; } = "";
    [Required, StringLength(300)] public string OptionC { get; set; } = "";
    [Required, StringLength(300)] public string OptionD { get; set; } = "";
    [Required, RegularExpression("^[ABCD]$")] public string CorrectOption { get; set; } = "A";
    [Range(1, 100)] public int Marks { get; set; } = 1;
}

public class Exam : IEntity
{
    public int Id { get; set; }
    [Required, StringLength(150)] public string Title { get; set; } = "";
    [Range(1, int.MaxValue)] public int SubjectId { get; set; }
    [Range(1, 600)] public int DurationMinutes { get; set; } = 30;
    [Range(1, 200)] public int QuestionCount { get; set; } = 10;

    // Filled in by the API when listing exams (not stored)
    [NotMapped] public int? TotalMarks { get; set; }   // null when questions are drawn at random
    [NotMapped] public bool Fixed { get; set; }        // true when specific questions were picked
}

/// Questions an exam uses. If an exam has none, questions are drawn at random from its subject.
public class ExamQuestion
{
    public int ExamId { get; set; }
    public int QuestionId { get; set; }
}

/// One student's sitting of an exam. The server owns the clock.
public class Attempt
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public int StudentId { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime EndsAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public string Status { get; set; } = "InProgress";   // InProgress | Submitted | AutoSubmitted
    public string QuestionIds { get; set; } = "";        // "3,7,9" in the order shown
    public string AnswersJson { get; set; } = "{}";      // {"3":"A","7":"C"}
}

public class ExamResult : IEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public int StudentId { get; set; }
    public int Score { get; set; }     // marks obtained
    public int Total { get; set; }     // marks available
    public DateTime TakenAt { get; set; } = DateTime.UtcNow;
    public int? AttemptId { get; set; }
}

// ---- DTOs ----
public record PaperQuestion(int Id, string Text, string OptionA, string OptionB, string OptionC, string OptionD, int Marks);
public class StartDto { public int StudentId { get; set; } }
public class AnswersDto { public Dictionary<int, string?> Answers { get; set; } = new(); }
public class PickDto { public List<int> QuestionIds { get; set; } = new(); }
public class EnrollDto { public List<int> StudentIds { get; set; } = new(); }
public record AttemptDto(int AttemptId, DateTime StartedAt, DateTime EndsAt, DateTime ServerNow, int ExamId,
    string ExamTitle, int DurationMinutes, List<PaperQuestion> Questions, Dictionary<int, string?> Answers);

// ---- Auth ----
public static class Roles
{
    public const string Admin = "Admin", Teacher = "Teacher", Student = "Student", User = "User";
    public static readonly string[] All = { Admin, Teacher, Student, User };     // every role that can exist
    public static readonly string[] Active = { Admin, Teacher, Student };        // roles that may use the app
    public static readonly string[] Staff = { Admin, Teacher };
}

public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.User;      // User (no access yet) | Student | Teacher | Admin
    public int? StudentId { get; set; }                 // link to the Students table for student accounts
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class RegisterDto
{
    [Required, MinLength(2), MaxLength(150)] public string FullName { get; set; } = "";
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = "";
    [Required, MinLength(8), MaxLength(100), RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "Password must contain a letter and a number.")] public string Password { get; set; } = "";
}

public class LoginDto
{
    [Required] public string Email { get; set; } = "";
    [Required] public string Password { get; set; } = "";
}

public class ProfileDto
{
    [Required, MinLength(2), MaxLength(150)] public string FullName { get; set; } = "";
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = "";
}

public class ChangePasswordDto
{
    [Required] public string CurrentPassword { get; set; } = "";
    [Required, MinLength(8), MaxLength(100), RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "Password must contain a letter and a number.")] public string NewPassword { get; set; } = "";
}

public class RoleDto { [Required] public string Role { get; set; } = ""; }

public class ForgotDto
{
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = "";
}

public class ResetDto
{
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = "";
    [Required, MaxLength(200)] public string Token { get; set; } = "";
    [Required, MinLength(8), MaxLength(100), RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "Password must contain a letter and a number.")] public string NewPassword { get; set; } = "";
}

/// One password-reset request. Only a hash of the token is stored, never the token itself.
public class PasswordReset
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public record AuthResponse(string Token, string FullName, string Email, string Role, int? StudentId);
