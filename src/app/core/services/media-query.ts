import { DOCUMENT } from '@angular/common';
import { Injectable, Signal, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class MediaQueryService {
  private readonly win = inject(DOCUMENT).defaultView;
  private readonly cache = new Map<string, Signal<boolean>>();

  /** A signal tracking `window.matchMedia(query).matches`. Listener lives for the app's lifetime. */
  matches(query: string): Signal<boolean> {
    const cached = this.cache.get(query);
    if (cached) return cached;
    const mq = this.win?.matchMedia?.(query);
    const state = signal(mq?.matches ?? false);
    mq?.addEventListener('change', () => state.set(mq.matches));
    const readonly = state.asReadonly();
    this.cache.set(query, readonly);
    return readonly;
  }

  prefersReducedMotion(): boolean {
    return this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }
}
