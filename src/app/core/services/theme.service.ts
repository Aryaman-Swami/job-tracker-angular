import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const THEME_COLOR: Record<Theme, string> = { dark: '#0e1116', light: '#f2f4f7' };

/** Theme lives on <html data-theme>; the inline script in index.html sets it before first paint. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly current = signal<Theme>(this.read());

  readonly theme = this.current.asReadonly();

  toggle(): void {
    const next: Theme = this.read() === 'dark' ? 'light' : 'dark';
    this.doc.documentElement.dataset['theme'] = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* private mode */
    }
    this.doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[next]);
    this.current.set(next);
  }

  private read(): Theme {
    return this.doc.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light';
  }
}
