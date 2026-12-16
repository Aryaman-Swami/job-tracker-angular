import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtsFeedback, AtsResult } from '../../../core/models/job.model';
import { Card } from '../../../shared/ui/card/card';
import { AtsScoreCard } from '../ats-score-card/ats-score-card';
import { PdfParseCheck } from '../pdf-parse-check/pdf-parse-check';

@Component({
  selector: 'app-ats-section',
  imports: [Card, AtsScoreCard, PdfParseCheck, FormsModule],
  templateUrl: './ats-section.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AtsSection {
  readonly jobId = input.required<number>();
  readonly atsResult = input<AtsResult | null>(null);
  readonly prevScore = input<number | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly tailoring = input(false);

  readonly run = output<void>();
  readonly applyGaps = output<AtsFeedback>();

  protected readonly extra = signal('');
  protected readonly missing = computed(() => this.atsResult()?.missing_keywords ?? []);
  protected readonly suggestions = computed(() => this.atsResult()?.suggestions ?? []);
  protected readonly nothingToApply = computed(
    () => !this.missing().length && !this.suggestions().length && !this.extra().trim(),
  );

  protected apply(): void {
    if (!this.atsResult() || this.nothingToApply()) return;
    this.applyGaps.emit({
      missing_keywords: [...this.missing()],
      suggestions: [...this.suggestions()],
      extra_instructions: this.extra().trim() || undefined,
    });
  }
}
