import { Directive, ElementRef, afterRenderEffect, inject, input, signal } from '@angular/core';

export interface IndicatorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A shared indicator (nav pill, stage underline) that slides to the selected element.
 * `[appIndicator]="'[aria-selected=true]'"` is the selector of the selected child; `indicatorDep`
 * is any value whose change should re-measure. Read the box via `#ind="appIndicator"` and `ind.rect()`.
 */
@Directive({ selector: '[appIndicator]', exportAs: 'appIndicator' })
export class Indicator {
  private readonly box = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly appIndicator = input.required<string>();
  readonly indicatorDep = input<unknown>(undefined);

  private readonly _rect = signal<IndicatorRect | null>(null);
  readonly rect = this._rect.asReadonly();

  constructor() {
    afterRenderEffect((onCleanup) => {
      const selector = this.appIndicator();
      this.indicatorDep();
      const measure = (): void => {
        const el = this.box.querySelector<HTMLElement>(selector);
        this._rect.set(
          el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null,
        );
      };
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(measure);
      ro.observe(this.box);
      onCleanup(() => ro.disconnect());
    });
  }
}
