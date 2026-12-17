import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

export interface AuthUser {
  _id: string;
  name: string;
  role: 'student' | 'faculty' | 'admin' | 'institution';
  department: string;
  registerNumberOrStaffId: string;
  idCardUrl?: string;
  needsDetails?: boolean;
  token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly API = 'https://smart-attendance-management-zmbn.onrender.com/api/auth';
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  currentUser = signal<AuthUser | null>(this.loadFromStorage());

  private loadFromStorage(): AuthUser | null {
    try {
      const s = localStorage.getItem('avc_user');
      return s ? JSON.parse(s) : null;
    } catch { return null; }
  }

  /** Login with ID + dept password */
  login(credentials: { registerId: string; password: string }): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.API}/login`, credentials).pipe(
      tap(user => {
        localStorage.setItem('avc_user', JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  /** Signup — no user password; uses dept password */
  signup(formData: FormData): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.API}/signup`, formData).pipe(
      tap(user => {
        localStorage.setItem('avc_user', JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  /** Save student academic details after signup */
  saveStudentDetails(details: any): Observable<any> {
    return this.http.post(`${this.API}/student-details`, details);
  }

  /** Check if a register/staff ID is already taken */
  checkIdAvailability(id: string): Observable<{ taken: boolean }> {
    return this.http.get<{ taken: boolean }>(`${this.API}/check-id/${encodeURIComponent(id)}`);
  }

  logout(): void {
    localStorage.removeItem('avc_user');
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return this.currentUser()?.token ?? null;
  }

  isLoggedIn(): boolean {
    return !!this.currentUser();
  }

  getRole(): string | null {
    return this.currentUser()?.role ?? null;
  }
}
