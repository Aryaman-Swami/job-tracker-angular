import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { Job, JobStatus } from '../../../core/models/job.model';
import { PIPELINE_STAGES, STATUS_LABELS } from '../../../core/utils/job-utils';
import { Indicator } from '../../../shared/directives/indicator';

/**
 * The application pipeline: one divided strip counting the loaded jobs at each stage.
 * It is also the status filter. The API filters by stage, so while one stage is selected
 * the other stages cannot be counted and show a dash instead of a wrong zero.
 */
@Component({
  selector: 'app-pipeline-strip',
  imports: [Indicator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pipeline-strip.html',
})
export class PipelineStrip {
  readonly jobs = input.required<Job[]>();
  readonly status = input<'all' | JobStatus>('all');
  readonly loading = input(false);
  readonly error = input(false);

  readonly statusChange = output<'all' | JobStatus>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly tabs: readonly (readonly ['all' | JobStatus, string])[] = [
    ['all', 'All stages'] as const,
    ...PIPELINE_STAGES.map((s) => [s, STATUS_LABELS[s]] as const),
  ];
  protected readonly indicatorDep = computed(() => `${this.status()}|${this.loading()}`);

  /** Count per stage id, or null when it cannot be known. */
  protected readonly counts = computed(() => {
    const status = this.status();
    const jobs = this.jobs();
    const out = new Map<'all' | JobStatus, number | null>();
    for (const [id] of this.tabs) {
      if (this.error()) out.set(id, null);
      else if (status === 'all')
        out.set(id, id === 'all' ? jobs.length : jobs.filter((j) => j.status === id).length);
      else out.set(id, id === status ? jobs.length : null);
    }
    return out;
  });

  protected onKeyDown(e: KeyboardEvent): void {
    const i = this.tabs.findIndex(([id]) => id === this.status());
    const n = this.tabs.length;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (i + 1) % n;
    if (e.key === 'ArrowLeft') next = (i - 1 + n) % n;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = n - 1;
    if (next == null) return;
    e.preventDefault();
    this.statusChange.emit(this.tabs[next][0]);
    const el = this.host.nativeElement.querySelectorAll<HTMLElement>('[role="tab"]')[next];
    el?.focus();
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}
