import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { JobView, SyncState } from '../../../core/models/job.model';
import { ThemeService } from '../../../core/services/theme.service';
import { Indicator } from '../../../shared/directives/indicator';
import { Mark } from '../../../shared/ui/mark/mark';

interface NavView {
  id: JobView;
  label: string;
  href: string;
}

export function syncText(state: SyncState): string {
  if (state === 'busy') return 'Syncing…';
  if (state === 'done') return 'Synced just now';
  if (state === 'failed') return 'Sync failed. Try again';
  return 'Sync jobs';
}

/** The labelled sidebar on desktop; the same content fills the phone's menu sheet. */
@Component({
  selector: 'app-sidebar',
  imports: [Mark, Indicator, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sidebar.html',
})
export class Sidebar {
  readonly view = input<JobView>('scraped');
  readonly toAsk = input(0);
  readonly needsReferral = input(false);
  readonly syncState = input<SyncState>('idle');
  readonly lastSynced = input<Date | null>(null);
  readonly sheet = input(false);

  readonly navigate = output<JobView>();
  readonly resume = output<void>();
  readonly toggleNeedsReferral = output<void>();
  readonly sync = output<void>();
  readonly logout = output<void>();

  protected readonly theme = inject(ThemeService);
  protected readonly views: readonly NavView[] = [
    { id: 'scraped', label: 'Scraped jobs', href: '#/jobs/scraped' },
    { id: 'manual', label: 'Added by me', href: '#/jobs/manual' },
  ];
  protected readonly syncText = syncText;
}
