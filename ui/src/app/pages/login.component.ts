import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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
      <div class="demo">
        <b>{{ 'auth.demoQ' | t }}</b>
        <div class="d-opt"><i>A</i>{{ 'auth.o1' | t }}</div>
        <div class="d-opt on"><i>B</i>{{ 'auth.o2' | t }}</div>
        <div class="d-opt"><i>C</i>{{ 'auth.o3' | t }}</div>
      </div>
    </section>

    <section class="auth-form">
      <button type="button" class="btn sm auth-lang" (click)="i18n.toggle()">{{ 'nav.lang' | t }}</button>
      <div class="auth-card">
        <img class="auth-mark" src="assets/brand/mark-color.png" alt="">
        <h1>{{ 'auth.welcome' | t }}</h1>
        <p class="sub">{{ 'auth.signinSub' | t }}</p>
        <form (ngSubmit)="submit()">
          @if (error) { <div class="alert" role="alert">{{ error }}</div> }
          <label class="field">{{ 'f.email' | t }}<input name="e" type="email" [(ngModel)]="email" [placeholder]="'auth.emailPh' | t" autocomplete="username" required></label>
          <label class="field">{{ 'f.password' | t }}<input name="p" type="password" [(ngModel)]="password" [placeholder]="'auth.loginPwPh' | t" autocomplete="current-password" required></label>
          <a class="link forgot" routerLink="/forgot-password">{{ 'auth.forgot' | t }}</a>
          <button class="btn primary" [disabled]="busy">{{ (busy ? 'auth.signingIn' : 'auth.signin') | t }}</button>
        </form>
        <p class="sub">{{ 'auth.newHere' | t }} <a class="link" routerLink="/register">{{ 'auth.create' | t }}</a></p>
      </div>
    </section>
  </div>`
})
export class LoginComponent {
  email = ''; password = ''; error = ''; busy = false;
  constructor(private auth: AuthService, private router: Router, public i18n: I18nService) {
    if (auth.isLoggedIn) router.navigate(['/dashboard']);
  }
  submit() {
    this.busy = true; this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => { this.error = this.i18n.error(e); this.busy = false; }
    });
  }
}
