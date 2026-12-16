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
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { PdfPreview } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { Dialog } from '../../../shared/directives/dialog';
import { pdfErrorMessage } from '../pdf-error';

export type SaveState = 'idle' | 'saving' | 'saved';
const RESUME_FILENAME = 'Aryaman_Swami_Resume';

/** Edit the base LaTeX resume, save it, or compile it to a PDF preview. */
@Component({
  selector: 'app-resume-modal',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './resume-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumeModal {
  private readonly api = inject(JobsApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input(false);

  readonly close = output<void>();
  /** Emitted with the compiled PDF so the parent can show the preview modal. */
  readonly generatePdf = output<PdfPreview>();

  protected readonly content = new FormControl('', { nonNullable: true });
  protected readonly loading = signal(false);
  protected readonly saveState = signal<SaveState>('idle');
  protected readonly pdfBusy = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly text = signal('');
  protected readonly hasContent = computed(() => this.text().length > 0);

  private loadSub?: Subscription;
  private savedTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.content.valueChanges.subscribe((v) => this.text.set(v));
    this.destroyRef.onDestroy(() => {
      this.loadSub?.unsubscribe();
      clearTimeout(this.savedTimer);
    });
    effect(() => {
      if (this.open()) untracked(() => this.load());
    });
  }

  private load(): void {
    this.error.set(null);
    this.saveState.set('idle');
    this.loading.set(true);
    this.loadSub?.unsubscribe();
    this.loadSub = this.api.getResume().subscribe({
      next: (d) => {
        this.content.setValue(d.content || '');
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load your base resume. Try opening it again.');
        this.loading.set(false);
      },
    });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close.emit();
  }

  protected save(): void {
    this.saveState.set('saving');
    this.error.set(null);
    this.api.saveResume(this.content.value).subscribe({
      next: () => {
        this.saveState.set('saved');
        clearTimeout(this.savedTimer);
        this.savedTimer = setTimeout(() => this.saveState.set('idle'), 1500);
      },
      error: () => {
        this.error.set('The resume was not saved. Try again.');
        this.saveState.set('idle');
      },
    });
  }

  protected makePdf(): void {
    const latex = this.content.value;
    if (!latex) return;
    this.pdfBusy.set(true);
    this.error.set(null);
    this.api.generatePdf(latex, RESUME_FILENAME).subscribe({
      next: (blob) => {
        this.pdfBusy.set(false);
        this.close.emit();
        this.generatePdf.emit({
          blob,
          filename: `${RESUME_FILENAME}.pdf`,
          latex,
          jobId: null,
          company: null,
        });
      },
      error: async (err: unknown) => {
        const reason = await pdfErrorMessage(err, 'The PDF did not compile.');
        this.error.set(reason || 'The PDF request did not reach the server. Try again.');
        this.pdfBusy.set(false);
      },
    });
  }
}
