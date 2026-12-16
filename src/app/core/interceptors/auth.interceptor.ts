import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { BACKEND_URL } from '../tokens/backend-url';

const LOGIN_URL = '/api/auth/login';

function isApiCall(url: string, backend: string): boolean {
  return url.startsWith('/api/') || (backend !== '' && url.startsWith(`${backend}/api/`));
}

/** Adds the Bearer token to API calls; on 401 (or no token) logs out and redirects to /login. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const backend = inject(BACKEND_URL);

  if (!isApiCall(req.url, backend) || req.url.endsWith(LOGIN_URL)) return next(req);

  const expire = (): void => {
    auth.logout();
    void router.navigate(['/login']);
  };

  const token = auth.token();
  if (!token) {
    expire();
    return throwError(
      () => new HttpErrorResponse({ status: 401, statusText: 'Not logged in', url: req.url }),
    );
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) expire();
      return throwError(() => err);
    }),
  );
};
