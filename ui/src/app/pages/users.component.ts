import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';

@Component({
  standalone: true, imports: [FormsModule, DatePipe, TPipe],
  template: `
  <header class="page-head">
    <div><h1>{{ 'users.title' | t }}</h1><p>{{ 'users.sub' | t }}</p></div>
    <span class="count">{{ 'users.count' | t:{ n: items.length } }}</span>
  </header>

  <div class="notice info">{{ 'users.note' | t }}</div>
  @if (msg) { <div class="notice" role="status">{{ msg }}</div> }
  @if (loadError) { <div class="alert" style="margin-bottom:16px" role="alert">{{ loadError }}</div> }
  @if (error) { <div class="alert" style="margin-bottom:16px" role="alert">{{ error }}</div> }

  <section class="panel flush">
    <div class="table-wrap"><table class="data">
      <thead><tr><th>{{ 'users.user' | t }}</th><th>{{ 'users.role' | t }}</th><th>{{ 'users.joined' | t }}</th><th></th></tr></thead>
      <tbody>
      @for (u of items; track u.id) {
        <tr>
          <td><div class="person"><span class="avatar">{{ u.fullName.charAt(0).toUpperCase() }}</span>
            <div>{{ u.fullName }} @if (isMe(u)) { <span class="tag key">{{ 'users.you' | t }}</span> }<div class="sub">{{ u.email }}</div></div></div></td>
          <td>
            <select class="role-select" [ngModel]="u.role" (ngModelChange)="setRole(u, $event)" [disabled]="isMe(u)">
              @for (r of roles; track r) { <option [value]="r">{{ 'role.' + r | t }}</option> }
            </select>
          </td>
          <td class="sub">{{ u.createdAt | date:'mediumDate':undefined:i18n.lang }}</td>
          <td><div class="row-actions">
            @if (!isMe(u)) { <button class="btn sm danger" (click)="del(u)">{{ 'common.delete' | t }}</button> }
          </div></td>
        </tr>
      }
      </tbody>
    </table></div>
  </section>`
})
export class UsersComponent {
  items: any[] = [];
  roles = ['Admin', 'Teacher', 'Student', 'User'];
  msg = ''; error = ''; loadError = '';
  constructor(private api: ApiService, private auth: AuthService, public i18n: I18nService) { this.load(); }
  isMe(u: any) { return u.email === this.auth.user?.email; }
  load() {
    this.loadError = '';
    this.api.list<any>('users').subscribe({ next: x => this.items = x, error: e => this.loadError = this.i18n.loadError(e) });
  }
  setRole(u: any, role: string) {
    this.msg = ''; this.error = '';
    this.api.put(`users/${u.id}/role`, { role }).subscribe({
      next: () => { u.role = role; this.msg = this.i18n.t('users.roleChanged'); },
      error: e => { this.error = this.i18n.error(e); this.load(); }
    });
  }
  del(u: any) {
    if (!confirm(this.i18n.t('common.confirmDelete'))) return;
    this.api.remove('users', u.id).subscribe({ next: () => this.load(), error: e => this.error = this.i18n.error(e) });
  }
}
