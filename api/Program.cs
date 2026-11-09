using System.Text;
using System.Threading.RateLimiting;
using ExamManager.Api;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDb>(o => o.UseSqlServer(builder.Configuration.GetConnectionString("Default")));
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ScopeService>();
builder.Services.AddScoped<AttemptService>();
builder.Services.AddHostedService<AttemptSweeper>();
builder.Services.AddControllers(o => o.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer",
        BearerFormat = "JWT", In = ParameterLocation.Header,
        Description = "Paste the token from /api/auth/login"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});

// Allowed browser origins (only needed when the UI is hosted on a different origin than the API)
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? new[] { "http://localhost:4200" };
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

// Behind nginx / a load balancer: trust X-Forwarded-For so rate limits apply per real client.
// (Keep the API container private - only the proxy should reach it.)
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

// Slow down password guessing: at most 20 sign-in / sign-up calls per minute per client.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});

var jwt = builder.Configuration.GetSection("Jwt");
var jwtKey = jwt["Key"];
if (string.IsNullOrEmpty(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException("Jwt:Key must be set and at least 32 characters long.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;   // keep claim names exactly as issued: sub, name, email, role, studentId
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt["Issuer"],
            ValidAudience = jwt["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            NameClaimType = "name",
            RoleClaimType = "role",
            ClockSkew = TimeSpan.Zero
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();

if (!app.Environment.IsDevelopment() && jwtKey.StartsWith("CHANGE-ME"))
    app.Logger.LogWarning("Jwt:Key is still the placeholder. Set Jwt__Key to a long random secret before real use!");

// Create / patch the database. Retries so it also works when SQL Server is still starting (Docker).
for (var attempt = 1; ; attempt++)
{
    try
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        db.Database.EnsureCreated();

        // Bring databases created by older versions up to date (each statement is safe to repeat).
        db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id           INT IDENTITY(1,1) PRIMARY KEY,
        FullName     NVARCHAR(MAX) NOT NULL,
        Email        NVARCHAR(256) NOT NULL,
        PasswordHash NVARCHAR(MAX) NOT NULL,
        Role         NVARCHAR(MAX) NOT NULL,
        StudentId    INT NULL,
        CreatedAt    DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME()
    );
    CREATE UNIQUE INDEX IX_Users_Email ON dbo.Users (Email);
END");
        db.Database.ExecuteSqlRaw("IF COL_LENGTH('dbo.Users','StudentId') IS NULL ALTER TABLE dbo.Users ADD StudentId INT NULL");
        db.Database.ExecuteSqlRaw("IF COL_LENGTH('dbo.Users','CreatedAt') IS NULL ALTER TABLE dbo.Users ADD CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME()");
        db.Database.ExecuteSqlRaw("IF COL_LENGTH('dbo.Questions','Marks') IS NULL ALTER TABLE dbo.Questions ADD Marks INT NOT NULL CONSTRAINT DF_Questions_Marks DEFAULT 1");
        db.Database.ExecuteSqlRaw("IF COL_LENGTH('dbo.Results','AttemptId') IS NULL ALTER TABLE dbo.Results ADD AttemptId INT NULL");
        db.Database.ExecuteSqlRaw("IF COL_LENGTH('dbo.Subjects','OwnerId') IS NULL ALTER TABLE dbo.Subjects ADD OwnerId INT NULL");
        db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'dbo.Enrollments', N'U') IS NULL
    CREATE TABLE dbo.Enrollments (
        SubjectId INT NOT NULL,
        StudentId INT NOT NULL,
        CONSTRAINT PK_Enrollments PRIMARY KEY (SubjectId, StudentId)
    )");
        db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'dbo.PasswordResets', N'U') IS NULL
    CREATE TABLE dbo.PasswordResets (
        Id        INT IDENTITY(1,1) PRIMARY KEY,
        UserId    INT NOT NULL,
        TokenHash NVARCHAR(MAX) NOT NULL,
        ExpiresAt DATETIME2 NOT NULL,
        UsedAt    DATETIME2 NULL,
        CreatedAt DATETIME2 NOT NULL
    )");
        db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'dbo.ExamQuestions', N'U') IS NULL
    CREATE TABLE dbo.ExamQuestions (
        ExamId     INT NOT NULL,
        QuestionId INT NOT NULL,
        CONSTRAINT PK_ExamQuestions PRIMARY KEY (ExamId, QuestionId)
    )");
        db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'dbo.Attempts', N'U') IS NULL
    CREATE TABLE dbo.Attempts (
        Id          INT IDENTITY(1,1) PRIMARY KEY,
        ExamId      INT NOT NULL,
        StudentId   INT NOT NULL,
        StartedAt   DATETIME2 NOT NULL,
        EndsAt      DATETIME2 NOT NULL,
        SubmittedAt DATETIME2 NULL,
        Status      NVARCHAR(MAX) NOT NULL,
        QuestionIds NVARCHAR(MAX) NOT NULL,
        AnswersJson NVARCHAR(MAX) NOT NULL
    )");

        if (builder.Configuration.GetValue("Seed:Demo", false)) SeedData.Run(db);
        break;
    }
    catch (Exception ex) when (attempt < 10)
    {
        app.Logger.LogWarning("Database not ready (attempt {Attempt}/10): {Message}", attempt, ex.Message);
        Thread.Sleep(3000);
    }
}

app.UseForwardedHeaders();

// Anything unexpected becomes a clean JSON error (details go to the log, not to the user).
app.UseExceptionHandler(errors => errors.Run(async ctx =>
{
    ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await ctx.Response.WriteAsJsonAsync(new { code = "server_error", message = "An unexpected error occurred." });
}));

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok("ok"));
app.Run();
