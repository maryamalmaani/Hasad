import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { Student } from '../models';

@Component({
  standalone: true, imports: [FormsModule, TPipe],
  template: `
  <header class="page-head">
    <div><h1>{{ 'students.title' | t }}</h1><p>{{ 'students.sub' | t }}</p></div>
    <span class="count">{{ 'students.count' | t:{ n: items.length } }}</span>
  </header>

  <section class="panel">
    <h2>{{ (m.id ? 'students.edit' : 'students.add') | t }}</h2>
    @if (error) { <div class="alert" style="margin-bottom:14px" role="alert">{{ error }}</div> }
    <form class="form-grid" (ngSubmit)="save()">
      <label class="field">{{ 'f.name' | t }}<input name="n" maxlength="150" [(ngModel)]="m.name" [placeholder]="'students.namePh' | t" required></label>
      <label class="field">{{ 'f.roll' | t }}<input name="r" maxlength="40" [(ngModel)]="m.rollNo" [placeholder]="'students.rollPh' | t" required></label>
      <label class="field">{{ 'f.email' | t }}<input name="e" type="email" [(ngModel)]="m.email" [placeholder]="'students.emailPh' | t"></label>
      <div class="actions">
        <button class="btn primary">{{ (m.id ? 'common.saveChanges' : 'students.addBtn') | t }}</button>
        @if (m.id) { <button type="button" class="btn" (click)="reset()">{{ 'common.cancel' | t }}</button> }
      </div>
    </form>
  </section>

  <section class="panel flush">
    @if (items.length) {
      <div class="table-wrap"><table class="data">
        <thead><tr><th>{{ 'th.student' | t }}</th><th>{{ 'f.roll' | t }}</th><th>{{ 'f.email' | t }}</th><th></th></tr></thead>
        <tbody>
        @for (s of items; track s.id) {
          <tr>
            <td><div class="person"><span class="avatar">{{ s.name.charAt(0).toUpperCase() }}</span>{{ s.name }}</div></td>
            <td><span class="tag">{{ s.rollNo }}</span></td>
            <td class="sub">{{ s.email || '—' }}</td>
            <td><div class="row-actions">
              <button class="btn sm" (click)="edit(s)">{{ 'common.edit' | t }}</button>
              @if (auth.isAdmin) { <button class="btn sm danger" (click)="del(s.id!)">{{ 'common.delete' | t }}</button> }
            </div></td>
          </tr>
        }
        </tbody>
      </table></div>
    } @else { <div class="empty">{{ 'students.empty' | t }}</div> }
  </section>`
})
export class StudentsComponent {
  items: Student[] = [];
  error = '';
  m: Partial<Student> = {};
  constructor(private api: ApiService, public auth: AuthService, private i18n: I18nService) { this.load(); }
  load() { this.api.list<Student>('students').subscribe(x => this.items = x); }
  edit(x: Student) { this.m = { ...x }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  reset() { this.m = {}; }
  save() {
    const o = this.m.id ? this.api.update('students', this.m.id, this.m) : this.api.create('students', this.m);
    o.subscribe({ next: () => { this.error = ''; this.reset(); this.load(); }, error: e => this.error = this.i18n.error(e) });
  }
  del(id: number) { if (confirm(this.i18n.t('common.confirmDelete'))) this.api.remove('students', id).subscribe({ next: () => this.load(), error: e => this.error = this.i18n.error(e) }); }
}
