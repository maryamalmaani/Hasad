import { Component, Input } from '@angular/core';
import { TPipe } from './i18n/i18n.service';

/** The password rule used everywhere (must match the API): 8+ characters, a letter and a number. */
export const isStrongPassword = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

@Component({
  selector: 'app-password-rules',
  standalone: true,
  imports: [TPipe],
  template: `
    <div class="pw-meter" aria-hidden="true"><i [class]="'s' + score" [style.width.%]="score * 25"></i></div>
    <div class="pw-label">{{ labels[score] | t }}</div>
    <ul class="pw-rules">
      <li [class.ok]="len">{{ 'pw.len' | t }}</li>
      <li [class.ok]="letter">{{ 'pw.letter' | t }}</li>
      <li [class.ok]="digit">{{ 'pw.digit' | t }}</li>
      @if (confirm !== undefined) { <li [class.ok]="match">{{ 'pw.match' | t }}</li> }
    </ul>`
})
export class PasswordRulesComponent {
  @Input() password = '';
  @Input() confirm?: string;
  labels = ['pw.s0', 'pw.s1', 'pw.s2', 'pw.s3', 'pw.s4'];

  get len() { return this.password.length >= 8; }
  get letter() { return /[A-Za-z]/.test(this.password); }
  get digit() { return /\d/.test(this.password); }
  get match() { return !!this.password && this.password === this.confirm; }
  /** 0-4: one point each for length, letter, number, and a bonus for a long or varied password */
  get score() {
    if (!this.password) return 0;
    const bonus = this.password.length >= 12 || /[^A-Za-z0-9]/.test(this.password) || (/[a-z]/.test(this.password) && /[A-Z]/.test(this.password));
    return [this.len, this.letter, this.digit].filter(Boolean).length + (this.len && this.letter && this.digit && bonus ? 1 : 0);
  }
}
