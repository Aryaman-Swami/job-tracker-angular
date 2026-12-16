import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { startWith } from 'rxjs';
import { Job, JobSubmit } from '../../../core/models/job.model';
import { SOURCE } from '../../../core/utils/job-utils';
import { Dialog } from '../../../shared/directives/dialog';

export const NEW_ROLE = '__new__';

/** Empty is fine; otherwise it must parse as an http(s) URL. */
export const optionalUrl: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const v = String(control.value ?? '').trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:' ? null : { url: true };
  } catch {
    return { url: true };
  }
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const optionalEmail: ValidatorFn = (control) => {
  const v = String(control.value ?? '').trim();
  return !v || EMAIL_RE.test(v) ? null : { email: true };
};

const notBlank: ValidatorFn = (control) =>
  String(control.value ?? '').trim() ? null : { required: true };

/** The role comes from the select (when saved roles exist) or the free-text field. */
export function roleValidator(hasRoles: () => boolean): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const select = String(group.get('roleSelect')?.value ?? '').trim();
    const typed = String(group.get('roleNew')?.value ?? '').trim();
    if (hasRoles() && select !== NEW_ROLE) return select ? null : { roleRequired: true };
    return typed ? null : { roleRequired: true };
  };
}

/** Add / edit a job. Emits `submit` with the trimmed payload; `id` is set when editing. */
@Component({
  selector: 'app-job-form-modal',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './job-form-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobFormModal {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly open = input(false);
  readonly job = input<Job | null>(null);
  readonly allJobs = input<readonly Job[]>([]);
  /** Parent-controlled save state. When left `null` the modal tracks it itself until closed. */
  readonly saving = input<boolean | null>(null);
  /** Parent-supplied failure message (e.g. 'The job was not saved...'). */
  readonly error = input<string | null>(null);

  readonly close = output<void>();
  readonly submit = output<JobSubmit>();

  protected readonly uniqueRoles = computed(() =>
    [
      ...new Set(
        this.allJobs()
          .filter((j) => j.source === SOURCE.MANUAL)
          .map((j) => j.role)
          .filter((r): r is string => !!r),
      ),
    ].sort((a, b) => a.localeCompare(b)),
  );

  protected readonly form = this.fb.group(
    {
      company: ['', [notBlank]],
      roleSelect: [''],
      roleNew: [''],
      jobRefId: [''],
      jobUrl: ['', [optionalUrl]],
      contactName: [''],
      contactEmail: ['', [optionalEmail]],
      linkedinUrl: ['', [optionalUrl]],
      needsReferral: [false],
      description: [''],
      notes: [''],
    },
    { validators: [roleValidator(() => this.uniqueRoles().length > 0)] },
  );

  private readonly roleSelectValue = toSignal(
    this.form.controls.roleSelect.valueChanges.pipe(startWith('')),
    { initialValue: '' },
  );
  protected readonly roleMode = computed<'select' | 'new'>(() =>
    this.uniqueRoles().length > 0 && this.roleSelectValue() !== NEW_ROLE ? 'select' : 'new',
  );

  protected readonly submitted = signal(false);
  private readonly pending = signal(false);
  protected readonly isSaving = computed(() => this.saving() ?? this.pending());
  protected readonly title = computed(() => (this.job() ? 'Edit job' : 'Add job'));

  constructor() {
    // Reset the form whenever the modal opens or a different job is edited.
    effect(() => {
      if (!this.open()) return;
      const job = this.job();
      untracked(() => this.resetFor(job));
    });
    // A failed save from the parent re-enables the button.
    effect(() => {
      if (this.error()) untracked(() => this.pending.set(false));
    });
    // Role validity depends on the saved-role list.
    effect(() => {
      this.uniqueRoles();
      untracked(() => this.form.updateValueAndValidity({ emitEvent: false }));
    });
    this.form.controls.roleSelect.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => {
      if (v !== NEW_ROLE) this.form.controls.roleNew.setValue('', { emitEvent: false });
      this.form.updateValueAndValidity();
    });
  }

  private resetFor(job: Job | null): void {
    this.submitted.set(false);
    this.pending.set(false);
    const roles = this.uniqueRoles();
    let roleSelect = '';
    let roleNew = '';
    if (job?.role) {
      if (roles.includes(job.role)) roleSelect = job.role;
      else {
        roleSelect = roles.length ? NEW_ROLE : '';
        roleNew = job.role;
      }
    } else if (!job && roles.length === 0) {
      roleSelect = '';
    }
    this.form.reset({
      company: job?.company ?? '',
      roleSelect,
      roleNew,
      jobRefId: job?.job_ref_id ?? '',
      jobUrl: job?.job_url ?? '',
      contactName: job?.contact_name ?? '',
      contactEmail: job?.contact_email ?? '',
      linkedinUrl: job?.linkedin_profile_url ?? '',
      needsReferral: job?.needs_referral ?? false,
      description: job?.description ?? '',
      notes: job?.notes ?? '',
    });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close.emit();
  }

  protected showError(name: 'company' | 'jobUrl' | 'contactEmail' | 'linkedinUrl'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const role = (this.roleMode() === 'new' ? v.roleNew : v.roleSelect).trim();
    const orNull = (s: string): string | null => s.trim() || null;
    this.pending.set(true);
    this.submit.emit({
      id: this.job()?.id,
      company: v.company.trim(),
      role,
      job_ref_id: orNull(v.jobRefId),
      contact_name: orNull(v.contactName),
      contact_email: orNull(v.contactEmail),
      job_url: orNull(v.jobUrl),
      linkedin_profile_url: orNull(v.linkedinUrl),
      needs_referral: v.needsReferral,
      description: orNull(v.description),
      notes: orNull(v.notes),
    });
  }
}
