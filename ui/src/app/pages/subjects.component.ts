import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { Student, Subject } from '../models';

@Component({
  standalone: true, imports: [FormsModule, TPipe],
  template: `
  <header class="page-head">
    <div><h1>{{ 'subjects.title' | t }}</h1><p>{{ 'subjects.sub' | t }}</p></div>
    <span class="count">{{ 'subjects.count' | t:{ n: items.length } }}</span>
  </header>

  <section class="panel">
    <h2>{{ (m.id ? 'subjects.edit' : 'subjects.add') | t }}</h2>
    @if (error) { <div class="alert" style="margin-bottom:14px" role="alert">{{ error }}</div> }
    <form class="form-grid" (ngSubmit)="save()">
      <label class="field">{{ 'f.subjectName' | t }}<input name="n" maxlength="120" [(ngModel)]="m.name" [placeholder]="'subjects.namePh' | t" required></label>
      @if (auth.isAdmin) {
        <label class="field">{{ 'f.owner' | t }}
          <select name="o" [(ngModel)]="m.ownerId">
            <option [ngValue]="null">{{ 'subjects.unassigned' | t }}</option>
            @for (t of teachers; track t.id) { <option [ngValue]="t.id">{{ t.fullName }}</option> }
          </select>
        </label>
      }
      <div class="actions">
        <button class="btn primary">{{ (m.id ? 'common.saveChanges' : 'subjects.addBtn') | t }}</button>
        @if (m.id) { <button type="button" class="btn" (click)="reset()">{{ 'common.cancel' | t }}</button> }
      </div>
    </form>
  </section>

  @if (enrollSubject) {
    <section class="panel">
      <h2>{{ 'enroll.title' | t:{ title: enrollSubject.name } }}</h2>
      <p class="sub" style="margin:-8px 0 14px">{{ 'enroll.sub' | t }}</p>
      @if (enrollMsg) { <div class="notice" role="status">{{ enrollMsg }}</div> }
      @if (allStudents.length) {
        <div class="filters" style="padding:0 0 12px;border:0">
          <input class="search" type="search" [(ngModel)]="enrollFilter" [placeholder]="'enroll.search' | t">
          <button class="btn sm" (click)="selectAll()">{{ 'pick.all' | t }}</button>
          <button class="btn sm" (click)="enrolled.clear()">{{ 'pick.clear' | t }}</button>
          <span class="count">{{ 'enroll.total' | t:{ n: enrolled.size } }}</span>
        </div>
        <div class="picklist">
          @for (s of visibleStudents; track s.id) {
            <label class="opt" [class.sel]="enrolled.has(s.id!)">
              <input type="checkbox" [checked]="enrolled.has(s.id!)" (change)="toggle(s.id!)">
              <span class="k">{{ s.name.charAt(0).toUpperCase() }}</span>
              <span style="flex:1">{{ s.name }}</span>
              <span class="tag">{{ s.rollNo }}</span>
            </label>
          }
        </div>
      } @else { <div class="empty">{{ 'students.empty' | t }}</div> }
      <div class="actions" style="margin-top:14px">
        <button class="btn primary" (click)="saveEnroll()">{{ 'pick.save' | t }}</button>
        <button class="btn" (click)="enrollSubject = null">{{ 'pick.close' | t }}</button>
      </div>
    </section>
  }

  <section class="panel flush">
    @if (items.length) {
      <table class="data">
        <thead><tr>
          <th>{{ 'f.subject' | t }}</th>
          @if (auth.isAdmin) { <th>{{ 'th.teacher' | t }}</th> }
          <th>{{ 'th.students' | t }}</th><th></th>
        </tr></thead>
        <tbody>
        @for (s of items; track s.id) {
          <tr>
            <td><div class="person"><span class="avatar">{{ s.name.charAt(0).toUpperCase() }}</span>{{ s.name }}</div></td>
            @if (auth.isAdmin) { <td>{{ s.ownerName || ('subjects.unassigned' | t) }}</td> }
            <td><span class="tag">{{ s.studentCount ?? 0 }}</span></td>
            <td><div class="row-actions">
              <button class="btn sm" (click)="openEnroll(s)">{{ 'subjects.enroll' | t }}</button>
              <button class="btn sm" (click)="edit(s)">{{ 'common.edit' | t }}</button>
              @if (auth.isAdmin) { <button class="btn sm danger" (click)="del(s.id!)">{{ 'common.delete' | t }}</button> }
            </div></td>
          </tr>
        }
        </tbody>
      </table>
    } @else { <div class="empty">{{ 'subjects.empty' | t }}</div> }
  </section>`
})
export class SubjectsComponent {
  items: Subject[] = [];
  teachers: { id: number; fullName: string }[] = [];
  error = '';
  m: Partial<Subject> = { ownerId: null };

  // enrollment panel
  enrollSubject: Subject | null = null;
  allStudents: Student[] = [];
  enrolled = new Set<number>();
  enrollFilter = ''; enrollMsg = '';

  constructor(private api: ApiService, public auth: AuthService, private i18n: I18nService) {
    if (auth.isAdmin) this.api.list<any>('users/teachers').subscribe(x => this.teachers = x);
    this.load();
  }
  load() { this.api.list<Subject>('subjects').subscribe(x => this.items = x); }
  edit(x: Subject) { this.m = { ...x }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  reset() { this.m = { ownerId: null }; }
  save() {
    const o = this.m.id ? this.api.update('subjects', this.m.id, this.m) : this.api.create('subjects', this.m);
    o.subscribe({ next: () => { this.error = ''; this.reset(); this.load(); }, error: e => this.error = this.i18n.error(e) });
  }
  del(id: number) {
    if (confirm(this.i18n.t('common.confirmDelete')))
      this.api.remove('subjects', id).subscribe({ next: () => this.load(), error: e => this.error = this.i18n.error(e) });
  }

  // ---- enroll students ----
  openEnroll(s: Subject) {
    this.enrollSubject = s; this.enrollMsg = ''; this.enrollFilter = ''; this.enrolled = new Set();
    this.api.list<Student>('students').subscribe(x => this.allStudents = x);
    this.api.get<number[]>(`subjects/${s.id}/students`).subscribe(ids => this.enrolled = new Set(ids));
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }
  get visibleStudents() {
    const f = this.enrollFilter.trim().toLowerCase();
    return f ? this.allStudents.filter(s => s.name.toLowerCase().includes(f) || s.rollNo.toLowerCase().includes(f)) : this.allStudents;
  }
  toggle(id: number) { this.enrolled.has(id) ? this.enrolled.delete(id) : this.enrolled.add(id); }
  selectAll() { this.visibleStudents.forEach(s => this.enrolled.add(s.id!)); }
  saveEnroll() {
    this.api.put(`subjects/${this.enrollSubject!.id}/students`, { studentIds: [...this.enrolled] }).subscribe({
      next: () => { this.enrollMsg = this.i18n.t('pick.saved'); this.load(); },
      error: e => this.error = this.i18n.error(e)
    });
  }
}
