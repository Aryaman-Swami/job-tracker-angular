import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { MediaQueryService } from '../../../core/services/media-query';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { buildResumeFilename } from '../../../core/utils/job-utils';
import { Dialog } from '../../../shared/directives/dialog';
import { pdfErrorMessage } from '../pdf-error';

type SaveState = 'idle' | 'saving' | 'saved';
type PdfTab = 'preview' | 'latex';
type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

/** Turns an Observable into a never-failing one yielding a tagged result. */
function settle<T>() {
  return (source: Observable<T>): Observable<Settled<T>> =>
    source.pipe(
      map((value): Settled<T> => ({ ok: true, value })),
      catchError((error: unknown) => of<Settled<T>>({ ok: false, error })),
    );
}

/** Preview a compiled PDF next to its LaTeX source; edit, save and recompile. */
@Component({
  selector: 'app-pdf-preview-modal',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './pdf-preview-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfPreviewModal {
  private readonly api = inject(JobsApiService);
  private readonly doc = inject(DOCUMENT);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input(false);
  readonly pdfBlob = input<Blob | null | undefined>(null);
  readonly initialLatex = input<string | null | undefined>('');
  readonly filename = input<string | null | undefined>('');
  readonly jobId = input<number | null | undefined>(null);
  readonly company = input<string | null | undefined>(null);

  readonly close = output<void>();
  /** Emitted with the new LaTeX after a successful save. */
  readonly saved = output<string>();

  protected readonly latex = new FormControl('', { nonNullable: true });
  protected readonly objectUrl = signal<string | null>(null);
  protected readonly safeUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.objectUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  protected readonly saveState = signal<SaveState>('idle');
  protected readonly error = signal<string | null>(null);
  protected readonly tab = signal<PdfTab>('preview');
  protected readonly compact = inject(MediaQueryService).matches('(max-width: 640px)');
  protected readonly showPreview = computed(() => !this.compact() || this.tab() === 'preview');
  protected readonly showLatex = computed(() => !this.compact() || this.tab() === 'latex');
  protected readonly heading = computed(() =>
    this.company() ? `Tailored resume for ${this.company()}` : 'Resume preview',
  );

  private currentUrl: string | null = null;
  private savedTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.revoke();
      clearTimeout(this.savedTimer);
    });

    // (Re)initialise whenever the modal opens or is handed a new blob; revoke the URL on cleanup.
    effect((onCleanup) => {
      if (!this.open()) return;
      const blob = this.pdfBlob();
      const initial = this.initialLatex();
      untracked(() => {
        this.latex.setValue(initial || '');
        this.error.set(null);
        this.saveState.set('idle');
        this.tab.set('preview');
        if (blob) this.setUrl(blob);
      });
      onCleanup(() => {
        this.revoke();
        this.objectUrl.set(null);
      });
    });
  }

  private setUrl(blob: Blob): void {
    this.revoke();
    this.currentUrl = URL.createObjectURL(blob);
    this.objectUrl.set(this.currentUrl);
  }

  private revoke(): void {
    if (this.currentUrl) {
      URL.revokeObjectURL(this.currentUrl);
      this.currentUrl = null;
    }
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close.emit();
  }

  protected saveAndRecompile(): void {
    const latex = this.latex.value;
    const jobId = this.jobId();
    if (!latex || !jobId) return;
    this.saveState.set('saving');
    this.error.set(null);
    const baseName = buildResumeFilename(this.company()).replace(/\.pdf$/, '');
    forkJoin({
      pdf: this.api.generatePdf(latex, baseName).pipe(settle()),
      save: this.api.saveTailoredLatex(jobId, latex).pipe(settle()),
    }).subscribe({
      next: async ({ pdf, save }) => {
        if (pdf.ok) this.setUrl(pdf.value);
        else
          this.error.set(
            (await pdfErrorMessage(
              pdf.error,
              'The PDF did not recompile. Check the LaTeX source.',
            )) || 'The request did not reach the server. Try again.',
          );
        if (save.ok) {
          this.saveState.set('saved');
          this.saved.emit(latex);
          clearTimeout(this.savedTimer);
          this.savedTimer = setTimeout(() => this.saveState.set('idle'), 1500);
        } else {
          if (!this.error()) this.error.set('Saving the LaTeX failed.');
          this.saveState.set('idle');
        }
      },
    });
  }

  protected download(): void {
    const url = this.objectUrl();
    if (!url) return;
    const a = this.doc.createElement('a');
    a.href = url;
    a.download = this.filename() || 'resume.pdf';
    a.click();
  }

  protected openTab(): void {
    const url = this.objectUrl();
    if (url) this.doc.defaultView?.open(url, '_blank');
  }
}
