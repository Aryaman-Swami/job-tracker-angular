import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Job } from '../../../core/models/job.model';
import { addedDayLabel, postedTime } from '../../../core/utils/job-utils';
import { Flip } from '../../../shared/directives/flip';
import { JobCard } from '../job-card/job-card';

export interface JobGroup {
  key: string;
  items: Job[];
}

/** Returns jobs ordered by the given sort key; `added_desc` keeps the API order. */
export function sortJobs(jobs: readonly Job[], sort: string): Job[] {
  if (sort === 'posted_desc') return [...jobs].sort((a, b) => postedTime(b) - postedTime(a));
  if (sort === 'posted_asc') return [...jobs].sort((a, b) => postedTime(a) - postedTime(b));
  return [...jobs];
}

@Component({
  selector: 'app-job-list',
  imports: [JobCard, Flip, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-list.html',
})
export class JobList {
  readonly jobs = input.required<Job[]>();
  readonly sort = input('added_desc');
  readonly loading = input(false);
  readonly error = input(false);
  readonly lastLoaded = input<Date | null>(null);
  readonly emptyText = input('');
  readonly hasMore = input(false);
  readonly loadingMore = input(false);
  readonly selectedJobId = input<number | null>(null);
  readonly tailoringIds = input<ReadonlySet<number>>(new Set());

  readonly retry = output<void>();
  readonly loadMore = output<void>();
  readonly select = output<Job>();

  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  protected readonly sorted = computed(() => sortJobs(this.jobs(), this.sort()));
  protected readonly flipIds = computed(() =>
    this.loading() || this.error() ? [] : this.sorted().map((j) => String(j.id)),
  );

  /** Newest-added keeps the day groups; the posting-date sorts read as one run. */
  protected readonly groups = computed<JobGroup[]>(() => {
    const sorted = this.sorted();
    if (this.sort() === 'added_desc') {
      const byKey = new Map<string, Job[]>();
      for (const job of sorted) {
        const key = addedDayLabel(job.created_at);
        const items = byKey.get(key);
        if (items) items.push(job);
        else byKey.set(key, [job]);
      }
      return [...byKey].map(([key, items]) => ({ key, items }));
    }
    if (!sorted.length) return [];
    return [
      {
        key: this.sort() === 'posted_desc' ? 'Most recently posted first' : 'Oldest posting first',
        items: sorted,
      },
    ];
  });
}
