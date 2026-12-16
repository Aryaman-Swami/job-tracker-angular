import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ApiError,
  AtsFeedback,
  Job,
  JobPatch,
  JobQuery,
  JobStatus,
  JobSubmit,
  JobView,
  PdfPreview,
  SortKey,
  SyncState,
} from '../../core/models/job.model';
import { AuthService } from '../../core/services/auth.service';
import { JobsApiService } from '../../core/services/jobs-api.service';
import { MediaQueryService } from '../../core/services/media-query';
import { SOURCE, STATUS_LABELS, postedShort, postedTime } from '../../core/utils/job-utils';

export const DAYS_PER_PAGE = 3;
export const VIEW_TITLES: Record<JobView, string> = {
  scraped: 'Scraped jobs',
  manual: 'Added by me',
};

export type RouteName = JobView | 'resume';

/** Hash routes: #/jobs/scraped (default), #/jobs/manual (also #/manual), #/resume. */
export function routeFromHash(hash: string): RouteName {
  if (hash.startsWith('#/jobs/manual') || hash.startsWith('#/manual')) return 'manual';
  if (hash.startsWith('#/resume')) return 'resume';
  return 'scraped';
}

/** The sentence under the page title, as data so the template decides the markup. */
export type Finding =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'stage'; count: number; label: string }
  | { kind: 'empty'; days: number }
  | { kind: 'nothing-to-ask'; count: number }
  | { kind: 'to-ask'; count: number; age: string | null };

const isAuthError = (e: unknown): boolean => e instanceof ApiError && e.status === 401;

/**
 * State and handlers of the authed shell (AuthedApp in App.jsx). Provided at the jobs route,
 * so one instance lives as long as the jobs page.
 */
@Injectable()
export class JobsStore {
  private readonly api = inject(JobsApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly initialRoute = routeFromHash(this.doc.defaultView?.location.hash ?? '');

  // ---- state (named like App.jsx's useState variables) ----
  readonly view = signal<JobView>(this.initialRoute === 'manual' ? 'manual' : 'scraped');
  readonly allJobs = signal<Job[]>([]);
  readonly status = signal<'all' | JobStatus>('all');
  readonly searchRaw = signal('');
  readonly sort = signal<SortKey>('added_desc');
  readonly needsReferral = signal(false);
  readonly selectedJobId = signal<number | null>(null);

  readonly jobModalOpen = signal(false);
  readonly editingJob = signal<Job | null>(null);
  readonly resumeModalOpen = signal(this.initialRoute === 'resume');
  readonly confirmJob = signal<Job | null>(null);

  readonly pdfPreview = signal<PdfPreview | null>(null);
  readonly syncState = signal<SyncState>('idle');
  readonly lastSynced = signal<Date | null>(null);
  readonly tailoringIds = signal<ReadonlySet<number>>(new Set());
  readonly tailorErrors = signal<Readonly<Record<number, string | null>>>({});

  readonly hasMore = signal(false);
  readonly nextBefore = signal<string | null>(null);
  readonly loadingMore = signal(false);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly lastLoaded = signal<Date | null>(null);

  // ---- derived ----
  readonly overlayDetail = inject(MediaQueryService).matches('(max-width: 899px)');
  readonly isFixture = false;
  readonly viewTitle = computed(() => VIEW_TITLES[this.view()]);
  readonly source = computed(() => (this.view() === 'manual' ? SOURCE.MANUAL : SOURCE.AUTO));
  readonly search = computed(() => this.searchRaw().trim().toLowerCase());
  readonly selectedJob = computed(
    () => this.allJobs().find((j) => j.id === this.selectedJobId()) ?? null,
  );
  readonly selectedTailoring = computed(() => {
    const job = this.selectedJob();
    return job ? this.tailoringIds().has(job.id) : false;
  });
  readonly selectedTailorError = computed(() => {
    const job = this.selectedJob();
    return job ? (this.tailorErrors()[job.id] ?? null) : null;
  });

  readonly baseParams = computed<JobQuery>(() => {
    const params: JobQuery = { source: this.source(), days: String(DAYS_PER_PAGE) };
    if (this.status() !== 'all') params['status'] = this.status();
    if (this.needsReferral()) params['needs_referral'] = 'true';
    if (this.search()) params['search'] = this.search();
    return params;
  });

  readonly toAsk = computed(() => this.allJobs().filter((j) => j.status === 'to_ask'));
  readonly oldestToAsk = computed(() =>
    this.toAsk().reduce<Job | null>(
      (old, j) => (!old || postedTime(j) < postedTime(old) ? j : old),
      null,
    ),
  );
  readonly toAskCount = computed(() =>
    this.status() === 'all' || this.status() === 'to_ask' ? this.toAsk().length : 0,
  );
  /** Count shown on the sidebar's "To ask" badge (scraped view only). */
  readonly sidebarToAsk = computed(() => (this.view() === 'scraped' ? this.toAskCount() : 0));

  readonly finding = computed<Finding>(() => {
    const jobs = this.allJobs();
    const status = this.status();
    if (this.loading()) return { kind: 'loading' };
    if (this.loadError()) return { kind: 'error' };
    if (status !== 'all')
      return { kind: 'stage', count: jobs.length, label: STATUS_LABELS[status].toLowerCase() };
    if (!jobs.length) return { kind: 'empty', days: DAYS_PER_PAGE };
    const toAsk = this.toAsk();
    if (!toAsk.length) return { kind: 'nothing-to-ask', count: jobs.length };
    const oldest = this.oldestToAsk();
    return { kind: 'to-ask', count: toAsk.length, age: oldest ? postedShort(oldest) : null };
  });

  readonly emptyText = computed(() => {
    const status = this.status();
    if (this.needsReferral() && status === 'all' && !this.search()) {
      return 'Nothing to ask for: no job here needs a referral.';
    }
    if (this.search())
      return `No company matches "${this.searchRaw().trim()}". Clear the search to see every job.`;
    if (status !== 'all') return `No jobs at ${STATUS_LABELS[status].toLowerCase()} in these days.`;
    if (this.view() === 'manual')
      return 'No jobs added yet. Use Add job to record one you found yourself.';
    return `No jobs scraped in the last ${DAYS_PER_PAGE} days. Sync jobs to fetch new postings.`;
  });

  private loadSeq = 0;

  constructor() {
    // Reload whenever the query changes; debounced so typing in search doesn't fire per keystroke.
    effect((onCleanup) => {
      this.baseParams();
      if (!this.search()) {
        untracked(() => void this.loadJobs());
        return;
      }
      const t = setTimeout(() => void this.loadJobs(), 300);
      onCleanup(() => clearTimeout(t));
    });

    // Hash routing: the sidebar links are real destinations.
    const win = this.doc.defaultView;
    if (win) {
      const onHash = (): void => this.applyRoute(routeFromHash(win.location.hash));
      win.addEventListener('hashchange', onHash);
      this.destroyRef.onDestroy(() => win.removeEventListener('hashchange', onHash));
    }
  }

  /** Reacts to a hash change: opens the resume, or switches view and resets selection/stage. */
  applyRoute(route: RouteName): void {
    if (route === 'resume') {
      this.resumeModalOpen.set(true);
      return;
    }
    if (this.view() !== route) {
      this.selectedJobId.set(null);
      this.status.set('all');
    }
    this.view.set(route);
  }

  closeResume(): void {
    this.resumeModalOpen.set(false);
    const win = this.doc.defaultView;
    if (win && routeFromHash(win.location.hash) === 'resume') {
      win.history.replaceState(null, '', `#/jobs/${this.view()}`);
    }
  }

  // ---- loading ----

  /** Loads the newest page of days, replacing whatever was loaded. */
  async loadJobs(): Promise<void> {
    const seq = ++this.loadSeq;
    try {
      const page = await firstValueFrom(this.api.listJobsPage(this.baseParams()));
      if (seq !== this.loadSeq) return; // a newer query superseded this one
      this.allJobs.set(page.jobs);
      this.hasMore.set(page.hasMore);
      this.nextBefore.set(page.nextBefore);
      this.loadError.set(false);
      this.lastLoaded.set(new Date());
    } catch (e) {
      if (seq !== this.loadSeq) return;
      if (!isAuthError(e)) this.loadError.set(true);
    }
    if (seq === this.loadSeq) this.loading.set(false);
  }

  retryLoad(): void {
    this.loading.set(true);
    void this.loadJobs();
  }

  async loadMore(): Promise<void> {
    if (!this.hasMore() || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await firstValueFrom(
        this.api.listJobsPage({ ...this.baseParams(), before: this.nextBefore() ?? '' }),
      );
      this.allJobs.update((jobs) => [...jobs, ...page.jobs]);
      this.hasMore.set(page.hasMore);
      this.nextBefore.set(page.nextBefore);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loadingMore.set(false);
    }
  }

  // ---- selection ----

  handleSelect(job: Job): void {
    this.selectedJobId.set(job.id);
  }

  handleCloseDetail(): void {
    const id = this.selectedJobId();
    this.selectedJobId.set(null);
    this.doc.defaultView?.requestAnimationFrame(() =>
      this.doc.querySelector<HTMLElement>(`.job-row[data-id="${id}"]`)?.focus(),
    );
  }

  // ---- toolbar / sidebar ----

  setStatus(status: 'all' | JobStatus): void {
    this.status.set(status);
  }

  toggleNeedsReferral(): void {
    this.needsReferral.update((v) => !v);
  }

  clearNeedsReferral(): void {
    this.needsReferral.set(false);
  }

  async handleSync(): Promise<void> {
    this.syncState.set('busy');
    try {
      const data = await firstValueFrom(this.api.sync());
      this.syncState.set(data.ok ? 'done' : 'failed');
      if (data.ok) {
        this.lastSynced.set(new Date());
        void this.loadJobs();
      }
    } catch {
      this.syncState.set('failed');
    }
    setTimeout(() => this.syncState.update((s) => (s === 'done' ? 'idle' : s)), 2500);
  }

  handleLogout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  // ---- add / edit / delete ----

  openAddModal(): void {
    this.editingJob.set(null);
    this.jobModalOpen.set(true);
  }

  openEditModal(job: Job): void {
    this.editingJob.set(job);
    this.jobModalOpen.set(true);
  }

  closeJobModal(): void {
    this.jobModalOpen.set(false);
  }

  /** Create or update; rejects on failure so the modal can show the error. */
  async handleJobSubmit(body: JobSubmit): Promise<void> {
    const { id, ...fields } = body;
    if (id) await firstValueFrom(this.api.updateJob(id, fields));
    else await firstValueFrom(this.api.createJob(fields));
    this.jobModalOpen.set(false);
    void this.loadJobs();
  }

  requestDelete(job: Job): void {
    this.confirmJob.set(job);
  }

  cancelDelete(): void {
    this.confirmJob.set(null);
  }

  async handleDeleteJob(): Promise<void> {
    const job = this.confirmJob();
    if (!job) return;
    await firstValueFrom(this.api.deleteJob(job.id));
    this.confirmJob.set(null);
    if (this.selectedJobId() === job.id) this.selectedJobId.set(null);
    void this.loadJobs();
  }

  async handleStatusChange(job: Job, newStatus: JobStatus): Promise<void> {
    await firstValueFrom(this.api.updateJob(job.id, { status: newStatus }));
    if (newStatus === 'not_interested') {
      if (this.selectedJobId() === job.id) this.selectedJobId.set(null);
      void this.loadJobs();
      return;
    }
    this.handleJobUpdated(job.id, { status: newStatus });
  }

  handleJobUpdated(id: number, patch: JobPatch): void {
    this.allJobs.update((jobs) => jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  // ---- tailoring: keyed by job id so several jobs can run at once ----

  async handleTailor(jobId: number, atsFeedback?: AtsFeedback): Promise<void> {
    this.tailoringIds.update((ids) => new Set(ids).add(jobId));
    this.tailorErrors.update((errs) => ({ ...errs, [jobId]: null }));
    try {
      const data = await firstValueFrom(this.api.tailor(jobId, atsFeedback));
      if (data.ok) {
        this.handleJobUpdated(jobId, {
          tailored_resume_latex: data.latex ?? null,
          tailored_skills_match: data.skillsMatch ?? null,
          _tailor_note: data.note || null,
        });
      } else {
        this.tailorErrors.update((errs) => ({
          ...errs,
          [jobId]: data.error || 'Claude did not return a resume.',
        }));
      }
    } catch {
      this.tailorErrors.update((errs) => ({
        ...errs,
        [jobId]: 'the request did not reach the server.',
      }));
    }
    this.tailoringIds.update((ids) => {
      const next = new Set(ids);
      next.delete(jobId);
      return next;
    });
  }

  // ---- PDF preview ----

  handleOpenPdfPreview(
    blob: Blob,
    filename: string,
    latex: string,
    jobId: number,
    company: string,
  ): void {
    this.pdfPreview.set({ blob, filename, latex, jobId, company });
  }

  handleResumePdfGenerated(blob: Blob, filename: string, latex: string): void {
    this.pdfPreview.set({ blob, filename, latex, jobId: null, company: null });
  }

  handlePdfSaved(latex: string): void {
    const jobId = this.pdfPreview()?.jobId;
    if (jobId) this.handleJobUpdated(jobId, { tailored_resume_latex: latex });
  }

  closePdfPreview(): void {
    this.pdfPreview.set(null);
  }
}
