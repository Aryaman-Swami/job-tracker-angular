import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Absolute base URL of the backend, used for the long-running endpoints (tailor, ATS, PDF). */
export const BACKEND_URL = new InjectionToken<string>('BACKEND_URL', {
  providedIn: 'root',
  factory: () => environment.backendUrl,
});

/** Alias kept for the contract's `API_BASE_URL` wording. */
export const API_BASE_URL = BACKEND_URL;
