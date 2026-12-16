import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

const TOKEN_KEY = 'jobtracker_token';
const EXPIRES_AT_KEY = 'jobtracker_token_expires_at';

interface LoginResponse {
  ok: boolean;
  token?: string;
  expiresInMs?: number;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly loggedIn = signal(this.readToken() !== null);
  /** Reactive login state; flips to false on logout or when the token expires. */
  readonly isLoggedIn = this.loggedIn.asReadonly();

  /** Returns the stored token, or null when missing or expired. */
  token(): string | null {
    return this.readToken();
  }

  login(username: string, password: string): Observable<void> {
    return this.http.post<LoginResponse>('/api/auth/login', { username, password }).pipe(
      tap((data) => {
        if (!data.ok || !data.token) throw new Error(data.message || 'Login failed');
        this.store(TOKEN_KEY, data.token);
        this.store(EXPIRES_AT_KEY, String(Date.now() + (data.expiresInMs ?? 0)));
        this.loggedIn.set(true);
      }),
      map(() => undefined),
    );
  }

  logout(): void {
    this.remove(TOKEN_KEY);
    this.remove(EXPIRES_AT_KEY);
    this.loggedIn.set(false);
  }

  /** Catches a token expiring while the tab is idle, not just on the next failed request. */
  checkExpiry(): void {
    if (this.loggedIn() && this.readToken() === null) this.loggedIn.set(false);
  }

  private readToken(): string | null {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const expiresAt = Number(localStorage.getItem(EXPIRES_AT_KEY) || 0);
      if (!token || Date.now() >= expiresAt) return null;
      return token;
    } catch {
      return null;
    }
  }

  private store(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable */
    }
  }

  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  }
}
