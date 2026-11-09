import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { Exam, Question, Subject } from '../models';

@Component({
  standalone: true, imports: [FormsModule, RouterLink, TPipe],
  template: `
  <header class="page-head">
    <div><h1>{{ 'exams.title' | t }}</h1><p>{{ (auth.isStaff ? 'exams.sub' : 'exams.subStudent') | t }}</p></div>
    <span class="count">{{ 'exams.count' | t:{ n: items.length } }}</span>
  </header>

  @if (auth.isStaff) {
    <section class="panel">
      <h2>{{ (m.id ? 'exams.edit' : 'exams.create') | t }}</h2>
      @if (error) { <div class="alert" style="margin-bottom:14px" role="alert">{{ error }}</div> }
      <form class="form-grid" (ngSubmit)="save()">
        <label class="field">{{ 'f.title' | t }}<input name="t" maxlength="150" [(ngModel)]="m.title" [placeholder]="'exams.titlePh' | t" required></label>
        <label class="field">{{ 'f.subject' | t }}
          <select name="s" [(ngModel)]="m.subjectId" required>
            <option [ngValue]="undefined" disabled>{{ 'f.chooseSubject' | t }}</option>
            @for (s of subjects; track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
          </select>
        </label>
        <label class="field">{{ 'f.duration' | t }}<input name="d" type="number" min="1" max="600" [(ngModel)]="m.durationMinutes" required></label>
        <label class="field">{{ 'f.qcount' | t }}<input name="q" type="number" min="1" max="200" [(ngModel)]="m.questionCount" required></label>
        <div class="actions">
          <button class="btn primary">{{ (m.id ? 'common.saveChanges' : 'exams.createBtn') | t }}</button>
          @if (m.id) { <button type="button" class="btn" (click)="reset()">{{ 'common.cancel' | t }}</button> }
        </div>
      </form>
    </section>
  }

  @if (pickExam) {
    <section class="panel">
      <h2>{{ 'pick.title' | t:{ title: pickExam.title } }}</h2>
      <p class="sub" style="margin:-8px 0 14px">{{ 'pick.sub' | t }}</p>
      @if (pickMsg) { <div class="notice" role="status">{{ pickMsg }}</div> }
      @if (pool.length) {
        <div class="filters" style="padding:0 0 12px;border:0">
          <input class="search" type="search" [(ngModel)]="pickFilter" [placeholder]="'pick.search' | t">
          <button class="btn sm" (click)="selectAll()">{{ 'pick.all' | t }}</button>
          <button class="btn sm" (click)="picked.clear()">{{ 'pick.clear' | t }}</button>
          <span class="count">{{ 'pick.total' | t:{ n: picked.size, m: pickedMarks } }}</span>
        </div>
        <div class="picklist">
          @for (x of visible; track x.id) {
            <label class="opt" [class.sel]="picked.has(x.id!)">
              <input type="checkbox" [checked]="picked.has(x.id!)" (change)="toggle(x.id!)">
              <span class="k">{{ x.correctOption }}</span>
              <span style="flex:1">{{ x.text }}</span>
              <span class="tag">{{ 'take.marks' | t:{ n: x.marks } }}</span>
            </label>
          }
        </div>
      } @else { <div class="empty">{{ 'pick.empty' | t }}</div> }
      <div class="actions" style="margin-top:14px">
        <button class="btn primary" (click)="savePick()">{{ 'pick.save' | t }}</button>
        <button class="btn" (click)="pickExam = null">{{ 'pick.close' | t }}</button>
      </div>
    </section>
  }

  <section class="panel flush">
    @if (items.length) {
      <div class="table-wrap"><table class="data">
        <thead><tr><th>{{ 'th.exam' | t }}</th><th>{{ 'f.subject' | t }}</th><th>{{ 'th.duration' | t }}</th><th>{{ 'th.questions' | t }}</th><th>{{ 'th.marks' | t }}</th><th></th></tr></thead>
        <tbody>
        @for (e of items; track e.id) {
          <tr>
            <td><b>{{ e.title }}</b></td>
            <td><span class="tag">{{ name(e.subjectId) }}</span></td>
            <td>{{ e.durationMinutes }} {{ 'common.minutes' | t }}</td>
            <td>{{ e.questionCount }} <span class="tag" [class.key]="e.fixed">{{ (e.fixed ? 'exams.selected' : 'exams.random') | t:{ n: e.questionCount } }}</span></td>
            <td>{{ e.totalMarks ?? '—' }}</td>
            <td><div class="row-actions">
              <a class="btn sm primary" [routerLink]="['/take', e.id]">{{ 'exams.start' | t }}</a>
              @if (auth.isStaff) {
                <button class="btn sm" (click)="openPick(e)">{{ 'exams.pick' | t }}</button>
                <button class="btn sm" (click)="edit(e)">{{ 'common.edit' | t }}</button>
                <button class="btn sm danger" (click)="del(e.id!)">{{ 'common.delete' | t }}</button>
              }
            </div></td>
          </tr>
        }
        </tbody>
      </table></div>
    } @else { <div class="empty">{{ (auth.isStaff ? 'exams.empty' : 'exams.emptyStudent') | t }}</div> }
  </section>`
})
export class ExamsComponent {
  items: Exam[] = [];
  subjects: Subject[] = [];
  m: Partial<Exam> = { durationMinutes: 30, questionCount: 10 };
  error = '';

  // question picker
  pickExam: Exam | null = null;
  pool: Question[] = [];
  picked = new Set<number>();
  pickFilter = ''; pickMsg = '';

  constructor(private api: ApiService, public auth: AuthService, private i18n: I18nService) {
    this.api.list<Subject>('subjects').subscribe(x => this.subjects = x);
    this.load();
  }
  name(id: number) { return this.subjects.find(s => s.id === id)?.name ?? ''; }
  load() { this.api.list<Exam>('exams').subscribe(x => this.items = x); }
  edit(x: Exam) { this.m = { ...x }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  reset() { this.m = { durationMinutes: 30, questionCount: 10 }; }
  save() {
    const o = this.m.id ? this.api.update('exams', this.m.id, this.m) : this.api.create('exams', this.m);
    o.subscribe({ next: () => { this.error = ''; this.reset(); this.load(); }, error: e => this.error = this.i18n.error(e) });
  }
  del(id: number) {
    if (confirm(this.i18n.t('common.confirmDelete')))
      this.api.remove('exams', id).subscribe({ next: () => this.load(), error: e => this.error = this.i18n.error(e) });
  }

  // ---- choose questions ----
  openPick(e: Exam) {
    this.pickExam = e; this.pickMsg = ''; this.pickFilter = ''; this.picked = new Set();
    this.api.get<Question[]>(`questions/bySubject/${e.subjectId}`).subscribe(q => this.pool = q);
    this.api.get<number[]>(`exams/${e.id}/questions`).subscribe(ids => this.picked = new Set(ids));
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }
  get visible() {
    const f = this.pickFilter.trim().toLowerCase();
    return f ? this.pool.filter(x => x.text.toLowerCase().includes(f)) : this.pool;
  }
  get pickedMarks() { return this.pool.filter(x => this.picked.has(x.id!)).reduce((a, x) => a + x.marks, 0); }
  toggle(id: number) { this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id); }
  selectAll() { this.visible.forEach(x => this.picked.add(x.id!)); }
  savePick() {
    this.api.put(`exams/${this.pickExam!.id}/questions`, { questionIds: [...this.picked] }).subscribe({
      next: () => { this.pickMsg = this.i18n.t('pick.saved'); this.load(); },
      error: e => this.error = this.i18n.error(e)
    });
  }
}
