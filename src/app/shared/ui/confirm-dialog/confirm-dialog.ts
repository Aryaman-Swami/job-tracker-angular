import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { Dialog } from '../../directives/dialog';

/**
 * A confirmation that names the object, in place of the browser's confirm().
 * Busy state: pass `busy` to control it from the parent; when left `null` the dialog
 * shows busy from the moment `confirm` is emitted until it is closed.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Dialog],
  templateUrl: './confirm-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly open = input(false);
  readonly title = input('');
  readonly body = input('');
  readonly confirmLabel = input('Delete');
  readonly busy = input<boolean | null>(null);

  readonly confirm = output<void>();
  readonly close = output<void>();

  private readonly pending = signal(false);
  protected readonly isBusy = computed(() => this.busy() ?? this.pending());

  constructor() {
    effect(() => {
      if (!this.open()) this.pending.set(false);
    });
  }

  protected onConfirm(): void {
    this.pending.set(true);
    this.confirm.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close.emit();
  }
}
