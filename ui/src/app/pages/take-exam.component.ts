import { Component, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { AttemptDto, Exam, ExamResult, PaperQuestion, Student } from '../models';

@Component({
  standalone: true, imports: [FormsModule, RouterLink, TPipe],
  template: `
  @if (!attempt && !result) {
    <div class="panel start-card">
      <h1>{{ exam?.title }}</h1>
      <p class="sub">{{ 'take.meta' | t:{ q: exam?.questionCount, m: exam?.durationMinutes } }}</p>
      @if (!auth.isStudent) {
        <label class="field">{{ 'take.who' | t }}
          <select [(ngModel)]="studentId">
            <option [ngValue]="0" disabled>{{ 'take.chooseStudent' | t }}</option>
            @for (s of students; track s.id) { <option [ngValue]="s.id">{{ s.rollNo }} — {{ s.name }}</option> }
          </select>
        </label>
      }
      <button class="btn primary" [disabled]="!studentId || busy" (click)="start()">{{ 'take.begin' | t }}</button>
      @if (error) { <p class="alert" style="margin-top:14px" role="alert">{{ error }}</p> }
    </div>
  }

  @if (attempt && !result) {
    @if (resumed) { <div class="notice" role="status">{{ 'take.resumed' | t }}</div> }
    <div class="paper">
      <aside class="side-sticky">
        <div class="timer" [class.low]="secondsLeft < 60">
          <svg viewBox="0 0 64 64"><circle class="track" cx="32" cy="32" r="26"/>
            <circle class="run" cx="32" cy="32" r="26" [attr.stroke-dasharray]="163.4" [attr.stroke-dashoffset]="dash"/></svg>
          <div><b dir="ltr">{{ mm }}:{{ ss }}</b><small>{{ 'take.timeLeft' | t }}</small></div>
        </div>
        <div class="nav-grid">
          @for (q of paper; track q.id; let i = $index) {
            <a [href]="'#q' + q.id" [class.done]="answers[q.id]" (click)="jump($event, q.id)">{{ i + 1 }}</a>
          }
        </div>
        <p style="font-size:13px;opacity:.75;margin:0 0 6px">{{ 'take.answered' | t:{ a: answered, n: paper.length } }}</p>
        <p style="font-size:12px;opacity:.6;margin:0 0 14px;min-height:16px">{{ saveState === 'saving' ? ('take.saving' | t) : saveState === 'saved' ? ('take.saved' | t) : '' }}</p>
        <button class="btn primary" (click)="submit()">{{ 'take.submit' | t }}</button>
      </aside>

      <div>
        @for (q of paper; track q.id; let i = $index) {
          <section class="q" [id]="'q' + q.id">
            <h3><em>{{ i + 1 }}</em><span style="flex:1">{{ q.text }}</span><span class="tag">{{ 'take.marks' | t:{ n: q.marks } }}</span></h3>
            @for (o of opts(q); track o.k) {
              <label class="opt" [class.sel]="answers[q.id] === o.k">
                <input type="radio" [name]="'q' + q.id" [value]="o.k" [ngModel]="answers[q.id]" (ngModelChange)="pick(q.id, $event)">
                <span class="k">{{ o.k }}</span>{{ o.v }}
              </label>
            }
          </section>
        }
      </div>
    </div>
  }

  @if (result) {
    @if (timedOut) { <div class="notice info" role="status">{{ 'take.timeUp' | t }}</div> }
    <div class="panel result" [class.fail]="pct < 50">
      <div class="ring-wrap">
        <svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="54"/>
          <circle class="run" cx="60" cy="60" r="54" [attr.stroke-dasharray]="339.3" [attr.stroke-dashoffset]="339.3 * (1 - pct / 100)"/></svg>
        <b dir="ltr">{{ pct }}%</b>
      </div>
      <h1>{{ (pct >= 50 ? 'common.pass' : 'common.fail') | t }}</h1>
      <p class="sub">{{ 'take.correct' | t:{ s: result.score, t: result.total } }}</p>
      <div class="actions" style="justify-content:center;margin-top:18px">
        <a class="btn primary" routerLink="/reports">{{ (auth.isStudent ? 'nav.myResults' : 'nav.reports') | t }}</a>
        <a class="btn" routerLink="/exams">{{ 'take.back' | t }}</a>
      </div>
    </div>

    @if (review?.items?.length) {
      <h2 style="margin:28px 0 12px">{{ 'take.review' | t }}</h2>
      @for (r of review.items; track r.questionId; let i = $index) {
        <section class="q">
          <h3><em>{{ i + 1 }}</em><span style="flex:1">{{ r.text }}</span>
            <span class="tag" [class.pass]="r.isCorrect" [class.fail]="!r.isCorrect">{{ (r.isCorrect ? 'common.pass' : 'common.fail') | t }}</span></h3>
          <p class="sub" style="margin:0 0 4px">{{ 'take.yourAnswer' | t }}: <b style="color:var(--text)">{{ r.selected ? r.selected + '. ' + optText(r, r.selected) : ('take.noAnswer' | t) }}</b></p>
          @if (!r.isCorrect) {
            <p class="sub" style="margin:0">{{ 'take.correctAnswer' | t }}: <b style="color:var(--green)">{{ r.correctOption }}. {{ optText(r, r.correctOption) }}</b></p>
          }
        </section>
      }
    }
  }`
})
export class TakeExamComponent implements OnDestroy {
  id = Number(this.route.snapshot.paramMap.get('id'));
  exam?: Exam;
  students: Student[] = [];
  studentId = 0;

  attempt?: AttemptDto;
  paper: PaperQuestion[] = [];
  answers: Record<number, string | null> = {};
  result?: ExamResult;
  review: any;

  secondsLeft = 0; totalSeconds = 1;
  endsAt = 0; skew = 0;
  busy = false; error = ''; resumed = false; timedOut = false;
  saveState: '' | 'saving' | 'saved' = '';
  private timer?: any; private saveTimer?: any;

  constructor(private api: ApiService, private route: ActivatedRoute, public auth: AuthService, private i18n: I18nService) {
    this.api.get<Exam>(`exams/${this.id}`).subscribe(e => this.exam = e);
    if (auth.isStudent) this.studentId = auth.user?.studentId ?? 0;   // students always take exams as themselves
    else this.api.list<Student>('students').subscribe(s => this.students = s);
  }

  get mm() { return String(Math.floor(this.secondsLeft / 60)).padStart(2, '0'); }
  get ss() { return String(this.secondsLeft % 60).padStart(2, '0'); }
  get dash() { return 163.4 * (1 - this.secondsLeft / this.totalSeconds); }
  get answered() { return Object.values(this.answers).filter(Boolean).length; }
  get pct() { return this.result?.total ? Math.round(100 * this.result.score / this.result.total) : 0; }
  opts(q: PaperQuestion) {
    return [{ k: 'A', v: q.optionA }, { k: 'B', v: q.optionB }, { k: 'C', v: q.optionC }, { k: 'D', v: q.optionD }];
  }
  optText(r: any, k: string) { return ({ A: r.optionA, B: r.optionB, C: r.optionC, D: r.optionD } as any)[k]; }
  jump(ev: Event, id: number) {
    ev.preventDefault();
    document.getElementById('q' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // The server decides the questions and the end time; we only show the countdown.
  start() {
    this.busy = true; this.error = '';
    this.api.post<AttemptDto>(`exams/${this.id}/start`, { studentId: this.studentId }).subscribe({
      next: a => { this.busy = false; this.begin(a); },
      error: e => { this.busy = false; this.error = this.i18n.error(e); }
    });
  }
  private begin(a: AttemptDto) {
    this.attempt = a;
    this.paper = a.questions;
    this.answers = {};
    a.questions.forEach(q => this.answers[q.id] = a.answers?.[q.id] ?? null);
    this.skew = Date.parse(a.serverNow) - Date.now();
    this.endsAt = Date.parse(a.endsAt);
    this.totalSeconds = Math.max(1, a.durationMinutes * 60);
    this.resumed = Date.parse(a.serverNow) - Date.parse(a.startedAt) > 5000;
    this.tick();
    this.timer = setInterval(() => this.tick(), 1000);
  }
  private tick() {
    this.secondsLeft = Math.max(0, Math.round((this.endsAt - (Date.now() + this.skew)) / 1000));
    if (this.secondsLeft <= 0 && !this.result) this.submit(true);
  }

  // Save answers a moment after every change so nothing is lost.
  pick(qid: number, value: string) {
    this.answers[qid] = value;
    this.saveState = 'saving';
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 600);
  }
  private save() {
    if (!this.attempt || this.result) return;
    this.api.put(`attempts/${this.attempt.attemptId}/answers`, { answers: this.answers }).subscribe({
      next: () => this.saveState = 'saved',
      error: e => {
        const code = e?.error?.code;
        if (code === 'time_up' || code === 'already_submitted') this.submit(true);   // the server already closed it
        else this.saveState = '';
      }
    });
  }

  submit(timedOut = false) {
    if (!this.attempt || this.result) return;
    clearInterval(this.timer); clearTimeout(this.saveTimer);
    this.api.post<ExamResult>(`attempts/${this.attempt.attemptId}/submit`, { answers: this.answers }).subscribe({
      next: r => {
        this.timedOut = timedOut;
        this.result = r;
        this.api.get<any>(`attempts/${r.attemptId ?? this.attempt!.attemptId}/review`).subscribe(rv => this.review = rv);
      },
      error: e => { this.error = this.i18n.error(e); this.attempt = undefined; }
    });
  }
  ngOnDestroy() { clearInterval(this.timer); clearTimeout(this.saveTimer); }
}
