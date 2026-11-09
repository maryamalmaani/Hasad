import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../environments/environment';

export interface AuthUser { token: string; fullName: string; email: string; role: string; studentId?: number | null; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private base = `${environment.apiUrl}/auth`;
  private key = 'em_auth';
  user: AuthUser | null = this.read();

  constructor(private http: HttpClient, private router: Router) {}

  get isLoggedIn() { return !!this.user; }
  get isAdmin() { return this.user?.role === 'Admin'; }
  get isTeacher() { return this.user?.role === 'Teacher'; }
  get isStudent() { return this.user?.role === 'Student'; }
  get isStaff() { return this.isAdmin || this.isTeacher; }
  /** Signed up but no role assigned yet: can only use the account page. */
  get isPending() { return this.user?.role === 'User'; }
  get token() { return this.user?.token ?? null; }

  login(email: string, password: string) {
    return this.http.post<AuthUser>(`${this.base}/login`, { email, password }).pipe(tap(u => this.save(u)));
  }
  register(fullName: string, email: string, password: string) {
    return this.http.post<AuthUser>(`${this.base}/register`, { fullName, email, password }).pipe(tap(u => this.save(u)));
  }
  forgot(email: string) { return this.http.post(`${this.base}/forgot-password`, { email }); }
  reset(email: string, token: string, newPassword: string) {
    return this.http.post(`${this.base}/reset-password`, { email, token, newPassword });
  }
  logout() {
    this.user = null;
    localStorage.removeItem(this.key);
    this.router.navigate(['/login']);
  }
  /** Used after the profile is edited: the API returns a fresh token. */
  updateUser(u: AuthUser) { this.save(u); }

  private save(u: AuthUser) { this.user = u; localStorage.setItem(this.key, JSON.stringify(u)); }
  private read(): AuthUser | null {
    try { return JSON.parse(localStorage.getItem(this.key) ?? 'null'); } catch { return null; }
  }
}
