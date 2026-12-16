import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
  ElementRef,
} from '@angular/core';

/** The job list's own toolbar: search by company, sort, and how many rows are shown. */
@Component({
  selector: 'app-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.html',
})
export class Toolbar {
  readonly search = input('');
  readonly sort = input('added_desc');
  readonly count = input(0);
  readonly loading = input(false);

  readonly searchChange = output<string>();
  readonly sortChange = output<string>();

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  protected readonly term = computed(() => this.search().trim());

  protected clear(): void {
    this.searchChange.emit('');
    this.searchInput()?.nativeElement.focus();
  }

  protected onSearch(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  protected onSort(event: Event): void {
    this.sortChange.emit((event.target as HTMLSelectElement).value);
  }
}
