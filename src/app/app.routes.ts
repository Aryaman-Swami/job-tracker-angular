import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { JobsStore } from './features/jobs/jobs.store';

/**
 * Matches every URL except /login, so '', '/manual', '/jobs/manual' and '/resume' all reuse one
 * route (and one JobsStore). The store reads the hash itself, as App.jsx did.
 */
export function jobsMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  return segments[0]?.path === 'login' ? null : { consumed: segments };
}

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    matcher: jobsMatcher,
    canActivate: [authGuard],
    providers: [JobsStore],
    loadComponent: () => import('./features/jobs/jobs-page/jobs-page').then((m) => m.JobsPage),
  },
  { path: '**', redirectTo: '' },
];
