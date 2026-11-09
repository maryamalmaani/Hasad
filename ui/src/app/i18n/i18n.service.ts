import { Injectable, Pipe, PipeTransform } from '@angular/core';
import { EN } from './en';
import { AR } from './ar';

export type Lang = 'en' | 'ar';
const DICT: Record<Lang, Record<string, string>> = { en: EN, ar: AR };

@Injectable({ providedIn: 'root' })
export class I18nService {
  lang: Lang = localStorage.getItem('em_lang') === 'ar' ? 'ar' : 'en';

  constructor() { this.apply(); }

  get dir() { return this.lang === 'ar' ? 'rtl' : 'ltr'; }
  set(l: Lang) { this.lang = l; localStorage.setItem('em_lang', l); this.apply(); }
  toggle() { this.set(this.lang === 'en' ? 'ar' : 'en'); }

  t(key: string, params?: Record<string, any>): string {
    let s = DICT[this.lang][key] ?? DICT.en[key] ?? key;
    if (params) for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
    return s;
  }

  /** Turns an HTTP error from the API into a friendly, translated message. */
  error(e: any): string {
    if (e?.status === 0) return this.t('err.network');
    if (e?.status === 429) return this.t('err.rate_limited');
    if (e?.status === 403) return this.t('err.forbidden');
    if (e?.status === 400 && e?.error?.errors) return this.t('err.validation');
    const code = e?.error?.code;
    return code && DICT.en['err.' + code] ? this.t('err.' + code) : this.t('err.generic');
  }

  /** Message for a page whose data failed to load, with the HTTP status to help diagnose. */
  loadError(e: any): string {
    return this.t('err.load') + (e?.status ? ` (${e.status})` : '');
  }

  private apply() {
    document.documentElement.lang = this.lang;
    document.documentElement.dir = this.dir;
  }
}

@Pipe({ name: 't', standalone: true, pure: false })
export class TPipe implements PipeTransform {
  constructor(private i18n: I18nService) {}
  transform(key: string, params?: Record<string, any>): string { return this.i18n.t(key, params); }
}
