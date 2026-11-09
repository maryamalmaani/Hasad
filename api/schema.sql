IF DB_ID('ExamManagerDb') IS NULL CREATE DATABASE ExamManagerDb;
GO
USE ExamManagerDb;
GO
CREATE TABLE Students (
    Id     INT IDENTITY(1,1) PRIMARY KEY,
    Name   NVARCHAR(MAX) NOT NULL,
    RollNo NVARCHAR(MAX) NOT NULL,
    Email  NVARCHAR(MAX) NOT NULL
);
CREATE TABLE Subjects (
    Id   INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(MAX) NOT NULL,
    OwnerId INT NULL
);
CREATE TABLE Questions (
    Id            INT IDENTITY(1,1) PRIMARY KEY,
    SubjectId     INT NOT NULL,
    Text          NVARCHAR(MAX) NOT NULL,
    OptionA       NVARCHAR(MAX) NOT NULL,
    OptionB       NVARCHAR(MAX) NOT NULL,
    OptionC       NVARCHAR(MAX) NOT NULL,
    OptionD       NVARCHAR(MAX) NOT NULL,
    CorrectOption NVARCHAR(MAX) NOT NULL,
    Marks         INT NOT NULL DEFAULT 1
);
CREATE TABLE Exams (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Title           NVARCHAR(MAX) NOT NULL,
    SubjectId       INT NOT NULL,
    DurationMinutes INT NOT NULL,
    QuestionCount   INT NOT NULL
);
CREATE TABLE Results (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    ExamId    INT NOT NULL,
    StudentId INT NOT NULL,
    Score     INT NOT NULL,
    Total     INT NOT NULL,
    TakenAt   DATETIME2 NOT NULL,
    AttemptId INT NULL
);

CREATE TABLE Users (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    FullName     NVARCHAR(MAX) NOT NULL,
    Email        NVARCHAR(256) NOT NULL,
    PasswordHash NVARCHAR(MAX) NOT NULL,
    Role         NVARCHAR(MAX) NOT NULL,
    StudentId    INT NULL,
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE UNIQUE INDEX IX_Users_Email ON Users (Email);

CREATE TABLE ExamQuestions (
    ExamId     INT NOT NULL,
    QuestionId INT NOT NULL,
    CONSTRAINT PK_ExamQuestions PRIMARY KEY (ExamId, QuestionId)
);
CREATE TABLE Attempts (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    ExamId      INT NOT NULL,
    StudentId   INT NOT NULL,
    StartedAt   DATETIME2 NOT NULL,
    EndsAt      DATETIME2 NOT NULL,
    SubmittedAt DATETIME2 NULL,
    Status      NVARCHAR(MAX) NOT NULL,
    QuestionIds NVARCHAR(MAX) NOT NULL,
    AnswersJson NVARCHAR(MAX) NOT NULL
);

CREATE TABLE PasswordResets (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    UserId    INT NOT NULL,
    TokenHash NVARCHAR(MAX) NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    UsedAt    DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL
);

CREATE TABLE Enrollments (
    SubjectId INT NOT NULL,
    StudentId INT NOT NULL,
    CONSTRAINT PK_Enrollments PRIMARY KEY (SubjectId, StudentId)
);
GO
