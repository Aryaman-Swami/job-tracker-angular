import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiError } from '../models/job.model';

function messageFor(err: HttpErrorResponse): string {
  if (err.status === 401) return 'Session expired';
  if (err.status === 0) return 'the request did not reach the server.';
  const body: unknown = err.error;
  if (body && typeof body === 'object') {
    const b = body as { message?: unknown; error?: unknown };
    if (typeof b.message === 'string' && b.message) return b.message;
    if (typeof b.error === 'string' && b.error) return b.error;
  }
  return `Request failed (${err.status})`;
}

/** Normalises every HttpErrorResponse into an {@link ApiError} with a readable message. */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        return throwError(() => new ApiError(messageFor(err), err.status, err.error));
      }
      return throwError(() => err);
    }),
  );
