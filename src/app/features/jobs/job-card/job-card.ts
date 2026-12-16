import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Job } from '../../../core/models/job.model';
import {
  STATUS_LABELS,
  STATUS_PILL,
  postedAgo,
  postedInfo,
  sourceLabel,
} from '../../../core/utils/job-utils';

/** One two-line row: company, job ID and posting age; then role, source, stage and match score. */
@Component({
  selector: 'app-job-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-card.html',
})
export class JobCard {
  readonly job = input.required<Job>();
  readonly selected = input(false);
  readonly tailoring = input(false);

  readonly select = output<Job>();

  protected readonly posted = computed(() => postedInfo(this.job()));
  protected readonly when = computed(() => postedAgo(this.job()));
  protected readonly source = computed(() => sourceLabel(this.job().source));
  protected readonly pillClass = computed(() => STATUS_PILL[this.job().status] || 'pill');
  protected readonly statusText = computed(
    () => STATUS_LABELS[this.job().status] || this.job().status,
  );
}
