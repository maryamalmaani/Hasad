import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { Exam, Student } from '../models';

@Component({
  standalone: true, imports: [FormsModule, DatePipe, TPipe],
  template: `
  <!-- Only visible when printing / saving as PDF -->
  <div class="print-head">
    <img src="assets/brand/logo-horizontal-color.png" alt="Hasad حصاد">
    <div>
      <h2>{{ (auth.isStaff ? 'reports.title' : 'nav.myResults') | t }}</h2>
      <div class="sub">{{ 'reports.generated' | t:{ d: now } }}@if (filterText) { · {{ filterText }} }</div>
    </div>
  </div>

  <header class="page-head">
    <div><h1>{{ (auth.isStaff ? 'reports.title' : 'nav.myResults') | t }}</h1>
      <p>{{ (auth.isStaff ? 'reports.sub' : 'reports.subStudent') | t }}</p></div>
    <div class="no-print" style="text-align:end">
      <button class="btn" (click)="exportPdf()">{{ 'reports.exportPdf' | t }}</button>
      <div class="sub" style="font-size:12px;margin-top:6px;max-width:260px">{{ 'reports.pdfHint' | t }}</div>
    </div>
  </header>

  <div class="stats">
    <div class="stat"><b>{{ attempts }}</b><span>{{ 'reports.taken' | t }}</span></div>
    <div class="stat"><b>{{ avg }}%</b><span>{{ 'reports.avg' | t }}</span></div>
    <div class="stat"><b>{{ passRate }}%</b><span>{{ 'reports.passRate' | t }}</span></div>
    @if (auth.isStaff) { <div class="stat"><b>{{ summary.length }}</b><span>{{ 'reports.available' | t }}</span></div> }
  </div>

  <div class="grid2">
    <section class="panel">
      <h2>{{ 'reports.chartDist' | t }}</h2>
      @for (r of distRows; track r.i) {
        <div class="hbar" [class]="'hbar l' + r.i">
          <span>{{ buckets[r.i] | t }}</span>
          <div class="bar"><i [style.width.%]="r.count / maxDist * 100"></i></div>
          <b>{{ r.count }}</b>
        </div>
      }
    </section>
    @if (auth.isStaff) {
      <section class="panel">
        <h2>{{ 'reports.byExam' | t }} — {{ 'reports.average' | t }}</h2>
        @for (s of summary; track s.examId) {
          <div class="hbar l2" style="grid-template-columns:110px 1fr 44px">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ s.exam }}</span>
            <div class="bar"><i [style.width.%]="s.average"></i></div>
            <b>{{ s.average }}%</b>
          </div>
        } @empty { <div class="empty" style="padding:20px">{{ 'reports.emptySummary' | t }}</div> }
      </section>
    }
  </div>

  @if (auth.isStaff) {
    <section class="panel flush" style="margin-bottom:20px">
      <div class="filters"><h2 style="margin:0">{{ 'reports.byExam' | t }}</h2></div>
      @if (summary.length) {
        <div class="table-wrap"><table class="data">
          <thead><tr><th>{{ 'th.exam' | t }}</th><th>{{ 'reports.attempts' | t }}</th><th>{{ 'reports.average' | t }}</th><th>{{ 'reports.highest' | t }}</th><th>{{ 'reports.lowest' | t }}</th><th>{{ 'reports.passRate' | t }}</th></tr></thead>
          <tbody>
          @for (s of summary; track s.examId) {
            <tr>
              <td><b>{{ s.exam }}</b></td>
              <td>{{ s.attempts }}</td>
              <td><div class="cell-bar"><div class="bar"><i [style.width.%]="s.average"></i></div>{{ s.average }}%</div></td>
              <td>{{ s.highest }}%</td>
              <td>{{ s.lowest }}%</td>
              <td><span class="tag" [class.pass]="s.attempts && s.passRate >= 50" [class.fail]="s.attempts && s.passRate < 50">{{ s.attempts ? s.passRate + '%' : ('reports.noAttempts' | t) }}</span></td>
            </tr>
          }
          </tbody>
        </table></div>
      } @else { <div class="empty">{{ 'reports.emptySummary' | t }}</div> }
    </section>
  }

  <section class="panel flush">
    <div class="filters">
      <h2 style="margin:0 12px 0 0">{{ 'reports.results' | t }}</h2>
      @if (auth.isStaff) {
        <select [(ngModel)]="examId" (ngModelChange)="load()">
          <option [ngValue]="0">{{ 'reports.allExams' | t }}</option>
          @for (e of exams; track e.id) { <option [ngValue]="e.id">{{ e.title }}</option> }
        </select>
        <select [(ngModel)]="studentId" (ngModelChange)="load()">
          <option [ngValue]="0">{{ 'reports.allStudents' | t }}</option>
          @for (s of students; track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
        </select>
      }
    </div>
    @if (results.length) {
      <div class="table-wrap"><table class="data">
        <thead><tr>
          @if (auth.isStaff) { <th>{{ 'th.student' | t }}</th> }
          <th>{{ 'th.exam' | t }}</th><th>{{ 'th.score' | t }}</th><th>{{ 'th.result' | t }}</th><th>{{ 'th.taken' | t }}</th>
        </tr></thead>
        <tbody>
        @for (r of results; track r.id) {
          <tr>
            @if (auth.isStaff) {
              <td><div class="person"><span class="avatar">{{ r.student.charAt(0).toUpperCase() }}</span>
                <div>{{ r.student }}<div class="sub">{{ r.rollNo }}</div></div></div></td>
            }
            <td>{{ r.exam }}</td>
            <td><div class="cell-bar"><div class="bar"><i [style.width.%]="r.percent"></i></div>{{ r.score }}/{{ r.total }}</div></td>
            <td><span class="tag" [class.pass]="r.passed" [class.fail]="!r.passed">{{ (r.passed ? 'common.pass' : 'common.fail') | t }}</span></td>
            <td class="sub">{{ r.takenAt | date:'medium':undefined:i18n.lang }}</td>
          </tr>
        }
        </tbody>
      </table></div>
    } @else { <div class="empty">{{ (auth.isStaff ? 'reports.emptyResults' : 'reports.emptyOwn') | t }}</div> }
  </section>`
})
export class ReportsComponent {
  summary: any[] = [];
  results: any[] = [];
  exams: Exam[] = [];
  students: Student[] = [];
  examId = 0; studentId = 0;
  now = '';
  buckets = ['dash.b0', 'dash.b1', 'dash.b2', 'dash.b3'];

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {
    if (auth.isStaff) {
      this.api.get<any[]>('reports/summary').subscribe(x => this.summary = x);
      this.api.list<Exam>('exams').subscribe(x => this.exams = x);
      this.api.list<Student>('students').subscribe(x => this.students = x);
    }
    this.load();
  }

  // Stats and chart come from the results below so they match what the person is looking at.
  get attempts() { return this.results.length; }
  get avg() { return this.attempts ? Math.round(this.results.reduce((a, r) => a + r.percent, 0) / this.attempts) : 0; }
  get passRate() { return this.attempts ? Math.round(100 * this.results.filter(r => r.passed).length / this.attempts) : 0; }
  get dist() {
    const d = [0, 0, 0, 0];
    for (const r of this.results) d[r.percent < 40 ? 0 : r.percent < 60 ? 1 : r.percent < 80 ? 2 : 3]++;
    return d;
  }
  get distRows() { return this.dist.map((count, i) => ({ i, count })); }
  get maxDist() { return Math.max(1, ...this.dist); }
  get filterText() {
    const parts: string[] = [];
    if (this.examId) parts.push(this.exams.find(e => e.id === this.examId)?.title ?? '');
    if (this.studentId) parts.push(this.students.find(s => s.id === this.studentId)?.name ?? '');
    return parts.filter(Boolean).join(' · ');
  }

  load() {
    const q = `?examId=${this.examId || ''}&studentId=${this.studentId || ''}`;
    this.api.get<any[]>('reports/results' + q).subscribe(x => this.results = x);
  }
  /** Opens the print dialog with a clean report layout; choose "Save as PDF" there. */
  exportPdf() {
    this.now = new Date().toLocaleString(this.i18n.lang);
    setTimeout(() => window.print());
  }
}
