export interface Student { id?: number; name: string; rollNo: string; email: string; }
export interface Subject { id?: number; name: string; ownerId?: number | null; ownerName?: string | null; studentCount?: number; }
export interface Question {
  id?: number; subjectId: number; text: string;
  optionA: string; optionB: string; optionC: string; optionD: string; correctOption: string; marks: number;
}
export interface Exam {
  id?: number; title: string; subjectId: number; durationMinutes: number; questionCount: number;
  totalMarks?: number | null; fixed?: boolean;
}
export interface PaperQuestion { id: number; text: string; optionA: string; optionB: string; optionC: string; optionD: string; marks: number; }
export interface AttemptDto {
  attemptId: number; startedAt: string; endsAt: string; serverNow: string; examId: number; examTitle: string;
  durationMinutes: number; questions: PaperQuestion[]; answers: Record<number, string | null>;
}
export interface ExamResult { id: number; score: number; total: number; attemptId?: number | null; }
