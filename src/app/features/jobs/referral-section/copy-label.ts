import { DestroyRef, inject, signal, Signal } from '@angular/core';

/** Clipboard-copy button label: idle text -> "Copied" (2s) or "Copy failed". Call in an injection context. */
export function createCopyLabel(idle: string): {
  label: Signal<string>;
  copy: (text: string) => Promise<void>;
} {
  const destroyRef = inject(DestroyRef);
  const label = signal(idle);
  let timer: ReturnType<typeof setTimeout> | undefined;
  destroyRef.onDestroy(() => clearTimeout(timer));

  async function copy(text: string): Promise<void> {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(text);
      label.set('Copied');
      timer = setTimeout(() => label.set(idle), 2000);
    } catch {
      label.set('Copy failed');
    }
  }
  return { label: label.asReadonly(), copy };
}
