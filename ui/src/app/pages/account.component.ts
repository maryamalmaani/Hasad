import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { AuthService, AuthUser } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { PasswordRulesComponent, isStrongPassword } from '../password-rules.component';

@Component({
  standalone: true, imports: [FormsModule, DatePipe, TPipe, PasswordRulesComponent],
  template: `
  <header class="page-head">
    <div><h1>{{ 'account.title' | t }}</h1><p>{{ 'account.sub' | t }}</p></div>
  </header>

  @if (loadError) { <div class="alert" style="margin-bottom:16px" role="alert">{{ loadError }}</div> }

  @if (auth.isPending) { <div class="notice info" role="status">{{ 'pending.text' | t }}</div> }

  @if (a) {
    <div class="account">
      <section class="panel profile-card">
        <span class="avatar big">{{ a.fullName.charAt(0).toUpperCase() }}</span>
        <h2 style="margin:12px 0 4px">{{ a.fullName }}</h2>
        <span class="tag key">{{ 'role.' + a.role | t }}</span>
        <dl>
          <dt>{{ 'f.email' | t }}</dt><dd>{{ a.email }}</dd>
          @if (a.rollNo) { <dt>{{ 'account.roll' | t }}</dt><dd>{{ a.rollNo }}</dd> }
          <dt>{{ 'account.since' | t }}</dt><dd>{{ a.createdAt | date:'mediumDate':undefined:i18n.lang }}</dd>
        </dl>
        <div class="seg" role="group" [attr.aria-label]="'account.language' | t">
          <button type="button" [class.on]="i18n.lang === 'en'" (click)="i18n.set('en')">English</button>
          <button type="button" [class.on]="i18n.lang === 'ar'" (click)="i18n.set('ar')">العربية</button>
        </div>
      </section>

      <div>
        <section class="panel">
          <h2>{{ 'account.profile' | t }}</h2>
          @if (profMsg) { <div class="notice" role="status">{{ profMsg }}</div> }
          @if (profErr) { <div class="alert" style="margin-bottom:14px" role="alert">{{ profErr }}</div> }
          <form #pf="ngForm" class="form-grid" (ngSubmit)="saveProfile()">
            <label class="field">{{ 'f.name' | t }}<input name="n" minlength="2" maxlength="150" [(ngModel)]="fullName" required></label>
            <label class="field">{{ 'f.email' | t }}<input name="e" type="email" email maxlength="256" [(ngModel)]="email" required></label>
            <div class="actions"><button class="btn primary" [disabled]="pf.invalid">{{ 'account.save' | t }}</button></div>
          </form>
        </section>

        <section class="panel">
          <h2>{{ 'account.password' | t }}</h2>
          @if (pwMsg) { <div class="notice" role="status">{{ pwMsg }}</div> }
          @if (pwErr) { <div class="alert" style="margin-bottom:14px" role="alert">{{ pwErr }}</div> }
          <form class="form-grid" (ngSubmit)="changePassword()">
            <label class="field">{{ 'account.current' | t }}<input name="c" type="password" [(ngModel)]="current" autocomplete="current-password" required></label>
            <label class="field">{{ 'account.new' | t }}<input name="p" type="password" maxlength="100" [(ngModel)]="next" autocomplete="new-password" required></label>
            <label class="field">{{ 'account.confirm' | t }}<input name="q" type="password" maxlength="100" [(ngModel)]="confirm" autocomplete="new-password" required></label>
            @if (next || confirm) { <div class="span-all"><app-password-rules [password]="next" [confirm]="confirm" /></div> }
            <div class="actions"><button class="btn primary" [disabled]="!current || !pwOk">{{ 'account.updatePw' | t }}</button></div>
          </form>
        </section>
      </div>
    </div>
  }`
})
export class AccountComponent {
  a: any;
  fullName = ''; email = '';
  current = ''; next = ''; confirm = '';
  loadError = '';
  profMsg = ''; profErr = ''; pwMsg = ''; pwErr = '';

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {
    this.api.get<any>('account').subscribe({
      next: x => { this.a = x; this.fullName = x.fullName; this.email = x.email; },
      error: e => this.loadError = this.i18n.loadError(e)
    });
  }

  get pwOk() { return isStrongPassword(this.next) && this.next === this.confirm; }

  saveProfile() {
    this.profMsg = ''; this.profErr = '';
    this.api.put<AuthUser>('account', { fullName: this.fullName, email: this.email }).subscribe({
      next: u => {
        this.auth.updateUser(u);                       // new token carries the new name/email
        this.a = { ...this.a, fullName: u.fullName, email: u.email };
        this.profMsg = this.i18n.t('account.saved');
      },
      error: e => this.profErr = this.i18n.error(e)
    });
  }

  changePassword() {
    this.pwMsg = ''; this.pwErr = '';
    if (!isStrongPassword(this.next)) { this.pwErr = this.i18n.t('account.short'); return; }
    if (this.next !== this.confirm) { this.pwErr = this.i18n.t('account.mismatch'); return; }
    this.api.post('account/password', { currentPassword: this.current, newPassword: this.next }).subscribe({
      next: () => { this.pwMsg = this.i18n.t('account.pwSaved'); this.current = this.next = this.confirm = ''; },
      error: e => this.pwErr = this.i18n.error(e)
    });
  }
}
