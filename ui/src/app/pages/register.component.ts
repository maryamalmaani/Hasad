import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';
import { PasswordRulesComponent, isStrongPassword } from '../password-rules.component';

@Component({
  standalone: true, imports: [FormsModule, RouterLink, TPipe, PasswordRulesComponent],
  template: `
  <div class="auth">
    <section class="auth-art">
      <img class="auth-logo" src="assets/brand/logo-horizontal-light.png" alt="Hasad حصاد">
      <div>
        <h2>{{ 'auth.regTitle' | t }}</h2>
        <p>{{ 'auth.regPara' | t }}</p>
      </div>
      <div class="demo">
        <b>{{ 'auth.firstAdmin' | t }}</b>
        <p class="sub" style="margin:6px 0 0">{{ 'auth.roleNote' | t }}</p>
      </div>
    </section>

    <section class="auth-form">
      <button type="button" class="btn sm auth-lang" (click)="i18n.toggle()">{{ 'nav.lang' | t }}</button>
      <div class="auth-card">
        <img class="auth-mark" src="assets/brand/mark-color.png" alt="">
        <h1>{{ 'auth.createTitle' | t }}</h1>
        <p class="sub">{{ 'auth.createSub' | t }}</p>
        <form #f="ngForm" (ngSubmit)="submit()">
          @if (error) { <div class="alert" role="alert">{{ error }}</div> }
          <label class="field">{{ 'f.name' | t }}
            <input name="n" #n="ngModel" minlength="2" maxlength="150" [(ngModel)]="fullName" [placeholder]="'students.namePh' | t" required>
            @if (n.invalid && n.touched) { <span class="hint">{{ 'val.name' | t }}</span> }
          </label>
          <label class="field">{{ 'f.email' | t }}
            <input name="e" #em="ngModel" type="email" email maxlength="256" [(ngModel)]="email" [placeholder]="'auth.emailPh' | t" autocomplete="username" required>
            @if (em.invalid && em.touched) { <span class="hint">{{ 'val.email' | t }}</span> }
          </label>
          <label class="field">{{ 'f.password' | t }}<input name="p" type="password" maxlength="100" [(ngModel)]="password" [placeholder]="'auth.pwPh' | t" autocomplete="new-password" required></label>
          <label class="field">{{ 'auth.confirm' | t }}<input name="c" type="password" maxlength="100" [(ngModel)]="confirm" [placeholder]="'auth.confirmPh' | t" autocomplete="new-password" required></label>
          @if (password || confirm) { <app-password-rules [password]="password" [confirm]="confirm" /> }
          <button class="btn primary" [disabled]="busy || f.invalid || !pwOk">{{ (busy ? 'auth.creating' : 'auth.create') | t }}</button>
        </form>
        <p class="sub">{{ 'auth.have' | t }} <a class="link" routerLink="/login">{{ 'auth.signin' | t }}</a></p>
      </div>
    </section>
  </div>`
})
export class RegisterComponent {
  fullName = ''; email = ''; password = ''; confirm = ''; error = ''; busy = false;
  constructor(private auth: AuthService, private router: Router, public i18n: I18nService) {
    if (auth.isLoggedIn) router.navigate(['/dashboard']);
  }
  get pwOk() { return isStrongPassword(this.password) && this.password === this.confirm; }
  submit() {
    if (!isStrongPassword(this.password)) { this.error = this.i18n.t('account.short'); return; }
    if (this.password !== this.confirm) { this.error = this.i18n.t('account.mismatch'); return; }
    this.busy = true; this.error = '';
    this.auth.register(this.fullName, this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => { this.error = this.i18n.error(e); this.busy = false; }
    });
  }
}
