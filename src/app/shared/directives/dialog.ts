import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, effect, inject, input, output } from '@angular/core';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * A dismissible overlay: focuses its first control (or `[data-autofocus]`) when opened, keeps Tab
 * inside it, emits `dialogClose` on Escape, and returns focus to whatever opened it.
 * Usage: `<div [appDialog]="open()" (dialogClose)="close.emit()">`.
 */
@Directive({ selector: '[appDialog]', exportAs: 'appDialog' })
export class Dialog {
  private readonly node = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);

  readonly appDialog = input<boolean>(false);
  readonly dialogClose = output<void>();

  constructor() {
    effect((onCleanup) => {
      if (!this.appDialog()) return;
      const opener = this.doc.activeElement as HTMLElement | null;
      const node = this.node;
      const first =
        node.querySelector<HTMLElement>('[data-autofocus]') ??
        node.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? node).focus();

      const onKey = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          this.dialogClose.emit();
          return;
        }
        if (e.key !== 'Tab') return;
        const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
          (el) => el.offsetParent !== null,
        );
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && this.doc.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && this.doc.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      };
      this.doc.addEventListener('keydown', onKey);
      this.doc.body.classList.add('has-overlay');
      onCleanup(() => {
        this.doc.removeEventListener('keydown', onKey);
        this.doc.body.classList.remove('has-overlay');
        if (opener && this.doc.contains(opener)) opener.focus();
      });
    });
  }
}
