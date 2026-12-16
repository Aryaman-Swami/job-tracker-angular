import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { PdfCheckResult } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';

/** "Can an ATS read this PDF?" Runs only when asked; no Claude call. */
@Component({
  selector: 'app-pdf-parse-check',
  templateUrl: './pdf-parse-check.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfParseCheck {
  private readonly api = inject(JobsApiService);

  readonly jobId = input.required<number>();

  protected readonly loading = signal(false);
  protected readonly result = signal<PdfCheckResult | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly lost = computed(() => this.result()?.keywords_lost_in_pdf ?? []);

  protected run(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.checkPdfText(this.jobId()).subscribe({
      next: (data) => {
        const res: PdfCheckResult = data;
        if (res.ok) this.result.set(res);
        else this.error.set(res.error || 'Check failed');
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(e instanceof Error && e.message ? e.message : 'Check failed');
        this.loading.set(false);
      },
    });
  }
}
