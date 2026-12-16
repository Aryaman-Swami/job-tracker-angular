import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AtsResult } from '../../../core/models/job.model';

const BREAKDOWN_LABELS: Record<string, string> = {
  keywords: 'Keyword match',
  skills: 'Skills',
  experience: 'Experience fit',
  title_alignment: 'Role alignment',
};

export const clampPct = (v: unknown): number => Math.max(0, Math.min(100, Number(v) || 0));

/** The match score as a figure over a bullet bar; grey tick is the previous score. */
@Component({
  selector: 'app-ats-score-card',
  templateUrl: './ats-score-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AtsScoreCard {
  readonly result = input.required<AtsResult>();
  readonly prevScore = input<number | null>(null);

  protected readonly clamp = clampPct;
  protected readonly change = computed(() => {
    const prev = this.prevScore();
    return prev != null ? this.result().score - prev : null;
  });
  protected readonly breakdownRows = computed(() =>
    Object.entries(this.result().breakdown ?? {}).map(([key, value]) => ({
      key,
      value: value as number,
      label: BREAKDOWN_LABELS[key] ?? key,
    })),
  );
  protected readonly absChange = computed(() => Math.abs(this.change() ?? 0));
}
