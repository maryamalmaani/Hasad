import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';

@Component({
  standalone: true, imports: [FormsModule, RouterLink, TPipe],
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
        <h1>{{ 'forgot.title' | t }}</h1>
        <p class="sub">{{ 'forgot.sub' | t }}</p>

        @if (sent) {
          <div class="notice" role="status" style="margin-top:24px">{{ 'forgot.sent' | t }}</div>
          <a class="btn" routerLink="/login">{{ 'forgot.back' | t }}</a>
        } @else {
          <form #f="ngForm" (ngSubmit)="submit()">
            @if (error) { <div class="alert" role="alert">{{ error }}</div> }
            <label class="field">{{ 'f.email' | t }}
              <input name="e" #em="ngModel" type="email" email maxlength="256" [(ngModel)]="email" [placeholder]="'auth.emailPh' | t" autocomplete="username" required>
              @if (em.invalid && em.touched) { <span class="hint">{{ 'val.email' | t }}</span> }
            </label>
            <button class="btn primary" [disabled]="busy || f.invalid">{{ (busy ? 'forgot.sending' : 'forgot.send') | t }}</button>
          </form>
          <p class="sub"><a class="link" routerLink="/login">{{ 'forgot.back' | t }}</a></p>
        }
      </div>
    </section>
  </div>`
})
export class ForgotPasswordComponent {
  email = ''; error = ''; busy = false; sent = false;
  constructor(private auth: AuthService, public i18n: I18nService) {}
  submit() {
    this.busy = true; this.error = '';
    this.auth.forgot(this.email).subscribe({
      next: () => { this.busy = false; this.sent = true; },
      error: e => { this.busy = false; this.error = this.i18n.error(e); }
    });
  }
}
