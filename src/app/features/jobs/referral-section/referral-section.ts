import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Job } from '../../../core/models/job.model';
import { buildReferralTemplate } from '../../../core/utils/job-utils';
import { Card } from '../../../shared/ui/card/card';
import { createCopyLabel } from './copy-label';

/** Referral message card with copy + "Mark as asked". */
@Component({
  selector: 'app-referral-message-section',
  imports: [Card],
  templateUrl: './referral-message-section.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReferralMessageSection {
  readonly job = input.required<Job>();
  readonly markAsked = output<void>();

  protected readonly text = computed(() => buildReferralTemplate(this.job()));
  private readonly copier = createCopyLabel('Copy message');
  protected readonly copyLabel = this.copier.label;
  protected copy(): void {
    void this.copier.copy(this.text());
  }
}

/** LinkedIn outreach note card. */
@Component({
  selector: 'app-linkedin-helper-section',
  imports: [Card],
  templateUrl: './linkedin-helper-section.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkedinHelperSection {
  readonly job = input.required<Job>();

  protected readonly url = computed(() => {
    const j = this.job();
    if (j.linkedin_profile_url) return j.linkedin_profile_url;
    const query = j.contact_name ? `${j.contact_name} ${j.company ?? ''}` : (j.company ?? '');
    return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}&origin=GLOBAL_SEARCH_HEADER`;
  });
  protected readonly note = computed(() => {
    const j = this.job();
    const firstName = j.contact_name ? j.contact_name.split(' ')[0] : null;
    const greeting = firstName ? `Hi ${firstName}` : 'Hi';
    return `${greeting}, I'm applying for a ${j.role ?? ''} role at ${j.company ?? ''} and would love a referral if you think I'd be a good fit. Happy to share my resume!`;
  });
  private readonly copier = createCopyLabel('Copy note');
  protected readonly copyLabel = this.copier.label;
  protected copy(): void {
    void this.copier.copy(this.note());
  }
}
