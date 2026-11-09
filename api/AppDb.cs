using ExamManager.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ExamManager.Api;

public class AppDb : DbContext
{
    public AppDb(DbContextOptions<AppDb> options) : base(options) { }
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Subject> Subjects => Set<Subject>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<Exam> Exams => Set<Exam>();
    public DbSet<ExamQuestion> ExamQuestions => Set<ExamQuestion>();
    public DbSet<Attempt> Attempts => Set<Attempt>();
    public DbSet<ExamResult> Results => Set<ExamResult>();
    public DbSet<User> Users => Set<User>();
    public DbSet<PasswordReset> PasswordResets => Set<PasswordReset>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().Property(u => u.Email).HasMaxLength(256);
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<ExamQuestion>().HasKey(x => new { x.ExamId, x.QuestionId });
        b.Entity<Enrollment>().HasKey(x => new { x.SubjectId, x.StudentId });
    }

    // All dates are stored as UTC; mark them as UTC when read so the browser shows the right local time.
    protected override void ConfigureConventions(ModelConfigurationBuilder cb)
    {
        cb.Properties<DateTime>().HaveConversion<UtcConverter>();
        cb.Properties<DateTime?>().HaveConversion<NullableUtcConverter>();
    }
}

public class UtcConverter : ValueConverter<DateTime, DateTime>
{
    public UtcConverter() : base(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc)) { }
}

public class NullableUtcConverter : ValueConverter<DateTime?, DateTime?>
{
    public NullableUtcConverter() : base(v => v, v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v) { }
}
