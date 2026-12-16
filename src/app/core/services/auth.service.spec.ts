import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  it('starts logged out with no token', () => {
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('stores the token and flips isLoggedIn on login', () => {
    let done = false;
    auth.login('u', 'p').subscribe(() => (done = true));
    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ username: 'u', password: 'p' });
    req.flush({ ok: true, token: 'abc', expiresInMs: 60_000 });
    expect(done).toBe(true);
    expect(auth.token()).toBe('abc');
    expect(auth.isLoggedIn()).toBe(true);
  });

  it('errors with the server message when login is rejected', () => {
    let message = '';
    auth.login('u', 'p').subscribe({ error: (e: Error) => (message = e.message) });
    http.expectOne('/api/auth/login').flush({ ok: false, message: 'Invalid credentials' });
    expect(message).toBe('Invalid credentials');
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('logout clears the token', () => {
    auth.login('u', 'p').subscribe();
    http.expectOne('/api/auth/login').flush({ ok: true, token: 'abc', expiresInMs: 60_000 });
    auth.logout();
    expect(auth.token()).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('treats an expired token as logged out', () => {
    localStorage.setItem('jobtracker_token', 'old');
    localStorage.setItem('jobtracker_token_expires_at', String(Date.now() - 1));
    expect(auth.token()).toBeNull();
  });

  it('checkExpiry flips the signal when the token lapses while idle', () => {
    auth.login('u', 'p').subscribe();
    http.expectOne('/api/auth/login').flush({ ok: true, token: 'abc', expiresInMs: 60_000 });
    localStorage.setItem('jobtracker_token_expires_at', String(Date.now() - 1));
    auth.checkExpiry();
    expect(auth.isLoggedIn()).toBe(false);
  });
});
