import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { createCopyLabel } from '../referral-section/copy-label';

/** The tailored resume card: progress, error, matched skills and LaTeX source. */
@Component({
  selector: 'app-tailor-section',
  imports: [Card],
  templateUrl: './tailor-section.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TailorSection {
  readonly company = input<string>('');
  readonly latex = input<string | null | undefined>(null);
  readonly skillsMatch = input<readonly string[] | null | undefined>(null);
  readonly note = input<string | null | undefined>(null);
  readonly tailoring = input(false);
  readonly error = input<string | null | undefined>(null);
  readonly pdfBusy = input(false);
  readonly pdfError = input<string | null | undefined>(null);

  readonly retry = output<void>();
  readonly generatePdf = output<string>();

  private readonly copier = createCopyLabel('Copy LaTeX');
  protected readonly copyLabel = this.copier.label;

  protected copy(): void {
    const latex = this.latex();
    if (latex) void this.copier.copy(latex);
  }
}
