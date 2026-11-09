import { Injectable } from '@angular/core';

export type Theme = 'light' | 'dark';
const KEY = 'em_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  theme: Theme = this.initial();

  constructor() { this.apply(); }

  get isDark() { return this.theme === 'dark'; }
  toggle() { this.set(this.isDark ? 'light' : 'dark'); }

  set(t: Theme) {
    this.theme = t;
    try { localStorage.setItem(KEY, t); } catch { /* storage unavailable */ }
    this.apply();
  }

  /** Saved choice first, otherwise follow the device setting. */
  private initial(): Theme {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch { /* storage unavailable */ }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private apply() {
    document.documentElement.setAttribute('data-theme', this.theme);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.isDark ? '#0e2a20' : '#0b3d2e');
  }
}
