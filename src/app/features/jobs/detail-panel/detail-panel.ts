import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AtsFeedback,
  AtsResult,
  Job,
  JobPatch,
  JobStatus,
  PdfPreview,
} from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import {
  STATUS_OPTIONS,
  companyTint,
  initials,
  postedInfo,
  sourceLabel,
} from '../../../core/utils/job-utils';
import { pdfErrorMessage } from '../../modals/pdf-error';
import { Card } from '../../../shared/ui/card/card';
import { AtsSection } from '../ats-section/ats-section';
import {
  LinkedinHelperSection,
  ReferralMessageSection,
} from '../referral-section/referral-section';
import { createCopyLabel } from '../referral-section/copy-label';
import { TailorSection } from '../tailor-section/tailor-section';

/** Payload of `jobUpdated`: merge `patch` into the job with `jobId`. */
export interface JobUpdate {
  jobId: number;
  patch: JobPatch;
}
/** Payload of `tailor`. */
export interface TailorRequest {
  jobId: number;
  atsFeedback: AtsFeedback | null;
}
/** Payload of `statusChange`. */
export interface StatusChange {
  job: Job;
  status: JobStatus;
}

export interface DetailRow {
  label: string;
  kind: 'text' | 'dash' | 'muted' | 'mono' | 'pill' | 'email' | 'link';
  value: string;
  href?: string;
}

const day = (d: string): string =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function detailRows(job: Job): DetailRow[] {
  return [
    job.needs_referral
      ? { label: 'Referral', kind: 'pill', value: 'Needed' }
      : { label: 'Referral', kind: 'text', value: 'Not needed' },
    job.contact_name
      ? { label: 'Contact', kind: 'text', value: job.contact_name }
      : { label: 'Contact', kind: 'dash', value: '' },
    job.contact_email
      ? {
          label: 'Email',
          kind: 'email',
          value: job.contact_email,
          href: `mailto:${job.contact_email}`,
        }
      : { label: 'Email', kind: 'dash', value: '' },
    job.linkedin_profile_url
      ? { label: 'LinkedIn', kind: 'link', value: 'View profile', href: job.linkedin_profile_url }
      : { label: 'LinkedIn', kind: 'dash', value: '' },
    {
      label: 'Source',
      kind: 'text',
      value: job.source === 'manual' ? 'Added by me' : sourceLabel(job.source),
    },
    job.date_posted
      ? { label: 'Posted', kind: 'text', value: day(job.date_posted) }
      : { label: 'Posted', kind: 'muted', value: 'Not given' },
    job.created_at
      ? { label: 'Added', kind: 'text', value: day(job.created_at) }
      : { label: 'Added', kind: 'dash', value: '' },
    job.job_ref_id
      ? { label: 'Job ID', kind: 'mono', value: job.job_ref_id }
      : { label: 'Job ID', kind: 'dash', value: '' },
    job.notes
      ? { label: 'Notes', kind: 'text', value: job.notes }
      : { label: 'Notes', kind: 'dash', value: '' },
  ];
}

const resultFromJob = (job: Job | null): AtsResult | null =>
  job && job.ats_score != null
    ? {
        score: job.ats_score,
        breakdown: job.ats_breakdown,
        matched_keywords: job.ats_matched_keywords,
        missing_keywords: job.ats_missing_keywords,
        suggestions: job.ats_suggestions,
      }
    : null;

/** The open job: header actions, match score, tailored resume, referral helpers and details. */
@Component({
  selector: 'app-detail-panel',
  imports: [Card, AtsSection, TailorSection, ReferralMessageSection, LinkedinHelperSection],
  templateUrl: './detail-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailPanel {
  private readonly api = inject(JobsApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly job = input<Job | null>(null);
  /** Phone layout: the panel is a pushed full-screen view. */
  readonly overlay = input(false);
  readonly tailoring = input(false);
  readonly tailorError = input<string | null | undefined>(null);

  readonly close = output<void>();
  readonly jobUpdated = output<JobUpdate>();
  readonly tailor = output<TailorRequest>();
  readonly openPdfPreview = output<PdfPreview>();
  readonly edit = output<Job>();
  readonly delete = output<Job>();
  readonly statusChange = output<StatusChange>();

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly companyTint = companyTint;
  protected readonly initials = initials;
  protected readonly sourceLabel = sourceLabel;

  private readonly jobId = computed(() => this.job()?.id ?? null);
  // These reset whenever a different job is opened.
  protected readonly atsResult = linkedSignal<AtsResult | null>(() => {
    this.jobId();
    return untracked(() => resultFromJob(this.job()));
  });
  protected readonly prevScore = linkedSignal<number | null>(() => (this.jobId(), null));
  protected readonly atsError = linkedSignal<string | null>(() => (this.jobId(), null));
  protected readonly pdfError = linkedSignal<string | null>(() => (this.jobId(), null));
  protected readonly closing = linkedSignal<boolean>(() => (this.jobId(), false));
  protected readonly atsLoading = signal(false);
  protected readonly pdfBusy = signal(false);

  private readonly descCopier = createCopyLabel('Copy');
  protected readonly descCopy = this.descCopier.label;

  protected readonly posted = computed(() => {
    const j = this.job();
    return j ? postedInfo(j) : null;
  });
  protected readonly rows = computed(() => {
    const j = this.job();
    return j ? detailRows(j) : [];
  });

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.closeTimer));

    // On a phone the open job is a pushed full-screen view: focus its heading, lock the
    // list behind it, and let Escape go back.
    effect((onCleanup) => {
      if (!this.overlay() || this.jobId() === null) return;
      untracked(() => this.heading()?.nativeElement.focus());
      document.body.classList.add('has-overlay');
      const onKey = (e: KeyboardEvent): void => {
        if (e.key === 'Escape' && !document.querySelector('.modal, .sheet')) this.back();
      };
      document.addEventListener('keydown', onKey);
      onCleanup(() => {
        document.removeEventListener('keydown', onKey);
        document.body.classList.remove('has-overlay');
      });
    });
  }

  protected back(): void {
    if (prefersReducedMotion()) {
      this.close.emit();
      return;
    }
    this.closing.set(true);
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.close.emit(), 220);
  }

  protected runTailor(job: Job, atsFeedback: AtsFeedback | null): void {
    this.tailor.emit({ jobId: job.id, atsFeedback });
  }

  protected onStatus(job: Job, event: Event): void {
    this.statusChange.emit({ job, status: (event.target as HTMLSelectElement).value as JobStatus });
  }

  protected runAtsScore(job: Job): void {
    this.atsLoading.set(true);
    this.atsError.set(null);
    this.api
      .runAtsScore(job.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.atsLoading.set(false);
          if (data.ok && data.score != null) {
            const result: AtsResult = {
              score: data.score,
              breakdown: data.breakdown,
              matched_keywords: data.matched_keywords,
              missing_keywords: data.missing_keywords,
              suggestions: data.suggestions,
            };
            if (this.jobId() === job.id) {
              const current = this.atsResult();
              if (current) this.prevScore.set(current.score);
              this.atsResult.set(result);
            }
            this.jobUpdated.emit({
              jobId: job.id,
              patch: {
                ats_score: result.score,
                ats_breakdown: result.breakdown ?? null,
                ats_matched_keywords: result.matched_keywords ?? null,
                ats_missing_keywords: result.missing_keywords ?? null,
                ats_suggestions: result.suggestions ?? null,
              },
            });
          } else if (this.jobId() === job.id) {
            this.atsError.set(data.error || 'the analysis did not finish.');
          }
        },
        error: () => {
          this.atsLoading.set(false);
          if (this.jobId() === job.id) this.atsError.set('the request did not reach the server.');
        },
      });
  }

  protected generatePdf(job: Job, latex: string): void {
    const baseName = (
      'Aryaman_Swami_Resume_' +
      (job.company || '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    ).replace(/_+$/, '');
    this.pdfBusy.set(true);
    this.pdfError.set(null);
    this.api
      .generatePdf(latex, baseName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.pdfBusy.set(false);
          this.openPdfPreview.emit({
            blob,
            filename: `${baseName}.pdf`,
            latex,
            jobId: job.id,
            company: job.company,
          });
        },
        error: async (err: unknown) => {
          const reason = await pdfErrorMessage(err, 'The PDF did not compile.');
          this.pdfBusy.set(false);
          if (!reason) {
            this.pdfError.set('The PDF request did not reach the server. Try again.');
            return;
          }
          this.downloadTex(latex, baseName);
          this.pdfError.set(
            `${reason} Downloaded the .tex instead, so you can compile it on Overleaf.`,
          );
        },
      });
  }

  private downloadTex(latex: string, baseName: string): void {
    const url = URL.createObjectURL(new Blob([latex], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.tex`;
    a.click();
    URL.revokeObjectURL(url);
  }

  protected copyDescription(job: Job): void {
    if (job.description) void this.descCopier.copy(job.description);
  }
}
