import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { Question, Subject } from '../models';

@Component({
  standalone: true, imports: [FormsModule, TPipe],
  template: `
  <header class="page-head">
    <div><h1>{{ 'questions.title' | t }}</h1><p>{{ 'questions.sub' | t }}</p></div>
    <span class="count">{{ 'questions.count' | t:{ n: total } }}</span>
  </header>

  <section class="panel">
    <h2>{{ (m.id ? 'questions.edit' : 'questions.add') | t }}</h2>
    @if (error) { <div class="alert" style="margin-bottom:14px" role="alert">{{ error }}</div> }
    <form class="form-grid" (ngSubmit)="save()">
      <label class="field">{{ 'f.subject' | t }}
        <select name="s" [(ngModel)]="m.subjectId" required>
          <option [ngValue]="undefined" disabled>{{ 'f.chooseSubject' | t }}</option>
          @for (s of subjects; track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
        </select>
      </label>
      <label class="field">{{ 'f.correct' | t }}
        <select name="k" [(ngModel)]="m.correctOption">
          @for (o of letters; track o) { <option [value]="o">{{ 'f.option' | t:{ k: o } }}</option> }
        </select>
      </label>
      <label class="field">{{ 'f.marks' | t }}<input name="mk" type="number" min="1" max="100" [(ngModel)]="m.marks" required></label>
      <label class="field span-all">{{ 'f.question' | t }}<textarea name="t" maxlength="1000" [(ngModel)]="m.text" [placeholder]="'questions.textPh' | t" required></textarea></label>
      <label class="field">{{ 'f.option' | t:{ k: 'A' } }}<input name="a" maxlength="300" [(ngModel)]="m.optionA" required></label>
      <label class="field">{{ 'f.option' | t:{ k: 'B' } }}<input name="b" maxlength="300" [(ngModel)]="m.optionB" required></label>
      <label class="field">{{ 'f.option' | t:{ k: 'C' } }}<input name="c" maxlength="300" [(ngModel)]="m.optionC" required></label>
      <label class="field">{{ 'f.option' | t:{ k: 'D' } }}<input name="d" maxlength="300" [(ngModel)]="m.optionD" required></label>
      <div class="actions span-all">
        <button class="btn primary">{{ (m.id ? 'common.saveChanges' : 'questions.addBtn') | t }}</button>
        @if (m.id) { <button type="button" class="btn" (click)="reset()">{{ 'common.cancel' | t }}</button> }
      </div>
    </form>
  </section>

  <section class="panel flush">
    <div class="filters">
      <input class="search" type="search" [(ngModel)]="q" (ngModelChange)="onSearch()" [placeholder]="'questions.search' | t">
      <select [(ngModel)]="filter" (ngModelChange)="page = 1; load()">
        <option [ngValue]="0">{{ 'questions.all' | t }}</option>
        @for (s of subjects; track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
      </select>
    </div>
    @if (items.length) {
      <div class="table-wrap"><table class="data">
        <thead><tr><th>{{ 'f.question' | t }}</th><th>{{ 'f.subject' | t }}</th><th>{{ 'th.answer' | t }}</th><th>{{ 'th.marks' | t }}</th><th></th></tr></thead>
        <tbody>
        @for (x of items; track x.id) {
          <tr>
            <td>{{ x.text }}</td>
            <td><span class="tag">{{ name(x.subjectId) }}</span></td>
            <td><span class="tag key">{{ x.correctOption }}</span></td>
            <td>{{ x.marks }}</td>
            <td><div class="row-actions">
              <button class="btn sm" (click)="edit(x)">{{ 'common.edit' | t }}</button>
              <button class="btn sm danger" (click)="del(x.id!)">{{ 'common.delete' | t }}</button>
            </div></td>
          </tr>
        }
        </tbody>
      </table></div>
      <div class="pager">
        <button class="btn sm" [disabled]="page <= 1" (click)="go(page - 1)">{{ 'pager.prev' | t }}</button>
        <span>{{ 'pager.page' | t:{ p: page, n: pages } }}</span>
        <button class="btn sm" [disabled]="page >= pages" (click)="go(page + 1)">{{ 'pager.next' | t }}</button>
      </div>
    } @else { <div class="empty">{{ (q || filter ? 'questions.noMatch' : 'questions.empty') | t }}</div> }
  </section>`
})
export class QuestionsComponent {
  items: Question[] = [];
  subjects: Subject[] = [];
  letters = ['A', 'B', 'C', 'D'];
  filter = 0; q = ''; page = 1; pageSize = 10; total = 0;
  error = '';
  m: Partial<Question> = { correctOption: 'A', marks: 1 };
  private searchTimer?: any;

  constructor(private api: ApiService, private i18n: I18nService) {
    this.api.list<Subject>('subjects').subscribe(x => this.subjects = x);
    this.load();
  }
  get pages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  name(id: number) { return this.subjects.find(s => s.id === id)?.name ?? ''; }

  load() {
    const p = new URLSearchParams({ page: String(this.page), pageSize: String(this.pageSize) });
    if (this.filter) p.set('subjectId', String(this.filter));
    if (this.q.trim()) p.set('q', this.q.trim());
    this.api.get<{ items: Question[]; total: number }>(`questions/search?${p}`).subscribe({
      next: r => { this.items = r.items; this.total = r.total; if (!r.items.length && this.page > 1) { this.page = 1; this.load(); } },
      error: e => this.error = this.i18n.error(e)
    });
  }
  onSearch() { clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => { this.page = 1; this.load(); }, 300); }
  go(p: number) { this.page = Math.min(Math.max(1, p), this.pages); this.load(); }

  edit(x: Question) { this.m = { ...x }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  reset() { this.m = { correctOption: 'A', marks: 1 }; }
  save() {
    const o = this.m.id ? this.api.update('questions', this.m.id, this.m) : this.api.create('questions', this.m);
    o.subscribe({ next: () => { this.error = ''; this.reset(); this.load(); }, error: e => this.error = this.i18n.error(e) });
  }
  del(id: number) {
    if (confirm(this.i18n.t('common.confirmDelete')))
      this.api.remove('questions', id).subscribe({ next: () => this.load(), error: e => this.error = this.i18n.error(e) });
  }
}
