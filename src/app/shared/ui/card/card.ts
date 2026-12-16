import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

let nextId = 0;

/** A panel with a title row. Collapsible cards put their title in a disclosure button. */
@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card.html',
})
export class Card {
  readonly title = input.required<string>();
  readonly collapsible = input(false);
  readonly defaultOpen = input(true);
  readonly className = input('');

  protected readonly bodyId = `card-body-${nextId++}`;
  private readonly toggled = signal<boolean | null>(null);
  protected readonly open = computed(() => this.toggled() ?? this.defaultOpen());
  protected readonly expanded = computed(() => !this.collapsible() || this.open());

  protected toggle(): void {
    this.toggled.set(!this.open());
  }
}
