import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from './auth.service';
import { I18nService, TPipe } from './i18n/i18n.service';
import { ThemeService } from './theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TPipe],
  template: `
  <div [class.shell]="auth.isLoggedIn">
    @if (auth.isLoggedIn) {
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard" aria-label="Hasad home"><img src="assets/brand/logo-horizontal-light.png" alt="Hasad حصاد"></a>
        <nav>
          @if (!auth.isPending) {
          <a routerLink="/dashboard" routerLinkActive="on">
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>{{ 'nav.dashboard' | t }}</a>
          @if (auth.isStaff) {
            <a routerLink="/students" routerLinkActive="on">
              <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><path d="M16 5.2a3 3 0 010 5.6M18 14.4c1.7.6 2.7 2.1 3 4.6"/></svg>{{ 'nav.students' | t }}</a>
            <a routerLink="/subjects" routerLinkActive="on">
              <svg viewBox="0 0 24 24"><path d="M4 5.5A1.5 1.5 0 015.5 4H19v14H5.5A1.5 1.5 0 004 19.5v-14z"/><path d="M4 19.5A1.5 1.5 0 005.5 21H19v-3"/></svg>{{ 'nav.subjects' | t }}</a>
            <a routerLink="/questions" routerLinkActive="on">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.8.6-1.5 1-1.5 2M12 17h.01"/></svg>{{ 'nav.questions' | t }}</a>
          }
          <a routerLink="/exams" routerLinkActive="on">
            <svg viewBox="0 0 24 24"><path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/></svg>{{ 'nav.exams' | t }}</a>
          <a routerLink="/reports" routerLinkActive="on">
            <svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>{{ (auth.isStudent ? 'nav.myResults' : 'nav.reports') | t }}</a>
          @if (auth.isAdmin) {
            <a routerLink="/users" routerLinkActive="on">
              <svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>{{ 'nav.users' | t }}</a>
          }
          } @else {
            <a routerLink="/account" routerLinkActive="on">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/></svg>{{ 'nav.account' | t }}</a>
          }
        </nav>

        <button class="lang" (click)="i18n.toggle()">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>
          {{ 'nav.lang' | t }}
        </button>
        <button class="lang theme" role="switch" [attr.aria-checked]="theme.isDark" (click)="theme.toggle()">
          @if (theme.isDark) {
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          } @else {
            <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>
          }
          <span class="theme-label">{{ (theme.isDark ? 'nav.light' : 'nav.dark') | t }}</span>
          <span class="switch" [class.on]="theme.isDark" aria-hidden="true"><i></i></span>
        </button>
        <div class="me">
          <a class="who-link" routerLink="/account" [title]="'nav.account' | t">
            <span class="avatar">{{ auth.user?.fullName?.charAt(0)?.toUpperCase() }}</span>
            <span class="who"><b>{{ auth.user?.fullName }}</b><small>{{ 'role.' + auth.user?.role | t }}</small></span>
          </a>
          <button class="out" (click)="auth.logout()" [title]="'nav.signout' | t" [attr.aria-label]="'nav.signout' | t">
            <svg viewBox="0 0 24 24"><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/></svg>
          </button>
        </div>
      </aside>
    }
    <main [class.pad]="auth.isLoggedIn"><router-outlet /></main>
  </div>`,
  styles: [`
    .shell{display:grid;grid-template-columns:240px 1fr;min-height:100vh}
    .sidebar{background:var(--green);color:#fff;padding:24px 16px;position:sticky;top:0;height:100vh;display:flex;flex-direction:column;overflow-y:auto}
    .brand{display:block;padding:4px 10px 30px}
    .brand img{height:46px;width:auto;display:block}
    nav{display:flex;flex-direction:column;gap:4px;margin-bottom:16px}
    nav a{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:10px;color:#c7d4c9;text-decoration:none;font-weight:500;border-inline-start:3px solid transparent;transition:background .15s,color .15s}
    nav a:hover{background:var(--green-2);color:#fff}
    nav a.on{background:var(--green-2);color:#fff;border-inline-start-color:var(--gold)}
    nav svg,.out svg,.lang svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .lang{margin-top:auto;display:flex;align-items:center;gap:10px;width:100%;background:none;border:1px solid rgba(255,255,255,.18);color:#c7d4c9;border-radius:10px;padding:9px 12px;font:500 14px var(--font);cursor:pointer;margin-bottom:10px}
    .lang:hover{background:var(--green-2);color:#fff}
    .lang.theme{margin-top:0}
    .theme-label{flex:1;text-align:start}
    .switch{width:34px;height:20px;border-radius:99px;background:rgba(255,255,255,.22);position:relative;flex:none;transition:background .2s}
    .switch i{position:absolute;top:2px;inset-inline-start:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:inset-inline-start .2s}
    .switch.on{background:var(--gold)}
    .switch.on i{inset-inline-start:16px}
    .me{display:flex;align-items:center;gap:6px;padding:10px;border-radius:12px;background:var(--green-2)}
    .who-link{display:flex;align-items:center;gap:10px;min-width:0;flex:1;color:#fff;text-decoration:none}
    .me .avatar{background:var(--gold);color:var(--green)}
    .who{min-width:0;line-height:1.25}
    .who b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .who small{color:#a8bcae;font-size:12px}
    .out{background:none;border:0;color:#c7d4c9;cursor:pointer;padding:6px;border-radius:8px}
    .out:hover{background:rgba(255,255,255,.1);color:#fff}
    :host-context([dir=rtl]) .out svg{transform:scaleX(-1)}
    .pad{padding:36px 40px 60px;max-width:1120px;width:100%;display:block}
    @media (max-width:860px){
      .shell{grid-template-columns:1fr}
      .sidebar{position:static;height:auto;padding:14px}
      .brand{padding-bottom:12px}
      nav{flex-direction:row;overflow-x:auto}
      nav a{white-space:nowrap}
      .lang{margin-top:0}
      .pad{padding:22px 16px}
    }`]
})
export class AppComponent {
  constructor(public auth: AuthService, public i18n: I18nService, public theme: ThemeService) {}
}
