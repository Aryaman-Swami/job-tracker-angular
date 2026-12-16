import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ApiError } from '../models/job.model';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';

describe('interceptors', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.setItem('jobtracker_token', 'tok');
    localStorage.setItem('jobtracker_token_expires_at', String(Date.now() + 60_000));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => localStorage.clear());

  it('adds the Bearer token to API calls', () => {
    http.get('/api/jobs').subscribe();
    expect(ctrl.expectOne('/api/jobs').request.headers.get('Authorization')).toBe('Bearer tok');
  });

  it('does not add a token to the login call', () => {
    http.post('/api/auth/login', {}).subscribe();
    expect(ctrl.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
  });

  it('logs out and redirects on 401', () => {
    let err: unknown;
    http.get('/api/jobs').subscribe({ error: (e: unknown) => (err = e) });
    ctrl.expectOne('/api/jobs').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toBe('Session expired');
  });

  it('fails without a request when there is no token', () => {
    auth.logout();
    let err: unknown;
    http.get('/api/jobs').subscribe({ error: (e: unknown) => (err = e) });
    ctrl.expectNone('/api/jobs');
    expect((err as ApiError).status).toBe(401);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('maps server error bodies to readable ApiErrors', () => {
    let err: ApiError | undefined;
    http.get('/api/jobs').subscribe({ error: (e: ApiError) => (err = e) });
    ctrl
      .expectOne('/api/jobs')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    expect(err?.message).toBe('boom');
    expect(err?.status).toBe(500);
    expect(navigate).not.toHaveBeenCalled();
  });
});
