import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
        <h2>{{ 'auth.tagline' | t }}</h2>
        <p>{{ 'auth.loginPara' | t }}</p>
      </div>
      <div></div>
    </section>

    <section class="auth-form">
      <button type="button" class="btn sm auth-lang" (click)="i18n.toggle()">{{ 'nav.lang' | t }}</button>
      <div class="auth-card">
        <img class="auth-mark" src="assets/brand/mark-color.png" alt="">
        <h1>{{ 'reset.title' | t }}</h1>

        @if (done) {
          <div class="notice" role="status" style="margin-top:24px">{{ 'reset.done' | t }}</div>
          <a class="btn primary" routerLink="/login">{{ 'auth.signin' | t }}</a>
        } @else if (!token || !email || badLink) {
          <div class="alert" role="alert" style="margin:24px 0">{{ 'reset.badLink' | t }}</div>
          <a class="btn primary" routerLink="/forgot-password">{{ 'reset.request' | t }}</a>
        } @else {
          <p class="sub">{{ 'reset.sub' | t }}</p>
          <form #f="ngForm" (ngSubmit)="submit()">
            @if (error) { <div class="alert" role="alert">{{ error }}</div> }
            <label class="field">{{ 'account.new' | t }}<input name="p" type="password" maxlength="100" [(ngModel)]="password" [placeholder]="'auth.pwPh' | t" autocomplete="new-password" required></label>
            <label class="field">{{ 'auth.confirm' | t }}<input name="c" type="password" maxlength="100" [(ngModel)]="confirm" [placeholder]="'auth.confirmPh' | t" autocomplete="new-password" required></label>
            @if (password || confirm) { <app-password-rules [password]="password" [confirm]="confirm" /> }
            <button class="btn primary" [disabled]="busy || !pwOk">{{ (busy ? 'reset.saving' : 'reset.btn') | t }}</button>
          </form>
        }
      </div>
    </section>
  </div>`
})
export class ResetPasswordComponent {
  token = ''; email = '';
  password = ''; confirm = '';
  error = ''; busy = false; done = false; badLink = false;

  constructor(route: ActivatedRoute, private auth: AuthService, public i18n: I18nService) {
    this.token = route.snapshot.queryParamMap.get('token') ?? '';
    this.email = route.snapshot.queryParamMap.get('email') ?? '';
  }
  get pwOk() { return isStrongPassword(this.password) && this.password === this.confirm; }

  submit() {
    this.busy = true; this.error = '';
    this.auth.reset(this.email, this.token, this.password).subscribe({
      next: () => { this.busy = false; this.done = true; },
      error: e => {
        this.busy = false;
        if (e?.error?.code === 'invalid_token') this.badLink = true;   // expired, used or wrong link
        else this.error = this.i18n.error(e);
      }
    });
  }
}
