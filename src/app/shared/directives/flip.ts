import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import { MediaQueryService } from '../../core/services/media-query';

/**
 * FLIP: rows (`[data-flip]`) that stay in the list glide to their new place when a filter or sort
 * reorders it; rows new to the view fade in. A pure "load more" append and the first render do not animate.
 * Usage: `<div [appFlip]="ids()">` where ids are the row keys in order.
 */
@Directive({ selector: '[appFlip]', exportAs: 'appFlip' })
export class Flip {
  private readonly box = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly media = inject(MediaQueryService);
  private previous: Map<string, number> | null = null;

  readonly appFlip = input<readonly (string | number)[]>([]);

  constructor() {
    afterRenderEffect(() => {
      const ids = this.appFlip().map(String);
      const rows = [...this.box.querySelectorAll<HTMLElement>('[data-flip]')];
      const now = new Map(
        rows.map((el) => [el.dataset['flip'] ?? '', el.getBoundingClientRect().top]),
      );
      const before = this.previous;
      this.previous = now;
      if (!before || this.media.prefersReducedMotion()) return;
      const beforeIds = [...before.keys()];
      const isAppend = beforeIds.length <= ids.length && beforeIds.every((id, i) => ids[i] === id);
      if (isAppend) return;
      const timing: KeyframeAnimationOptions = {
        duration: 180,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      };
      for (const el of rows) {
        if (typeof el.animate !== 'function') return;
        const key = el.dataset['flip'] ?? '';
        const old = before.get(key);
        if (old === undefined) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], timing);
          continue;
        }
        const dy = old - (now.get(key) ?? old);
        if (Math.abs(dy) > 1)
          el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], timing);
      }
    });
  }
}
