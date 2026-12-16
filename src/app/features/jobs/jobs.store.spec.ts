import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ApiError, Job, JobPage } from '../../core/models/job.model';
import { AuthService } from '../../core/services/auth.service';
import { JobsApiService } from '../../core/services/jobs-api.service';
import { JobsStore, routeFromHash } from './jobs.store';

function job(id: number, patch: Partial<Job> = {}): Job {
  return {
    id,
    company: `Co${id}`,
    role: 'Dev',
    status: 'to_ask',
    source: 'n8n',
    needs_referral: false,
    job_ref_id: null,
    contact_name: null,
    contact_email: null,
    job_url: null,
    notes: null,
    description: null,
    linkedin_profile_url: null,
    tailored_resume_latex: null,
    tailored_skills_match: null,
    date_posted: null,
    created_at: new Date().toISOString(),
    updated_at: null,
    ats_score: null,
    ats_breakdown: null,
    ats_matched_keywords: null,
    ats_missing_keywords: null,
    ats_suggestions: null,
    ats_scored_at: null,
    ...patch,
  };
}

const page = (jobs: Job[], hasMore = false, nextBefore: string | null = null): JobPage => ({
  jobs,
  hasMore,
  nextBefore,
});

describe('routeFromHash', () => {
  it('maps hashes to routes', () => {
    expect(routeFromHash('#/jobs/manual')).toBe('manual');
    expect(routeFromHash('#/manual')).toBe('manual');
    expect(routeFromHash('#/resume')).toBe('resume');
    expect(routeFromHash('')).toBe('scraped');
  });
});

describe('JobsStore', () => {
  let api: {
    listJobsPage: ReturnType<typeof vi.fn>;
    updateJob: ReturnType<typeof vi.fn>;
    createJob: ReturnType<typeof vi.fn>;
    deleteJob: ReturnType<typeof vi.fn>;
    tailor: ReturnType<typeof vi.fn>;
    sync: ReturnType<typeof vi.fn>;
  };

  function create(): JobsStore {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        JobsStore,
        { provide: JobsApiService, useValue: api },
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
    return TestBed.inject(JobsStore);
  }

  async function settle(): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    window.location.hash = '';
    api = {
      listJobsPage: vi.fn(() => of(page([job(1), job(2, { status: 'applied' })], true, 'cursor'))),
      updateJob: vi.fn(() => of(job(1))),
      createJob: vi.fn(() => of(job(9))),
      deleteJob: vi.fn(() => of(undefined)),
      tailor: vi.fn(),
      sync: vi.fn(() => of({ ok: true })),
    };
  });
  afterEach(() => vi.useRealTimers());

  it('loads the first page on creation with source and days params', async () => {
    const store = create();
    await settle();
    expect(api.listJobsPage).toHaveBeenCalledWith({ source: 'n8n', days: '3' });
    expect(store.allJobs()).toHaveLength(2);
    expect(store.loading()).toBe(false);
    expect(store.hasMore()).toBe(true);
    expect(store.finding()).toEqual({ kind: 'to-ask', count: 1, age: expect.any(String) });
  });

  it('debounces search by 300ms and sends the normalised term', async () => {
    const store = create();
    await settle();
    api.listJobsPage.mockClear();
    store.searchRaw.set('  Acme ');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(299);
    expect(api.listJobsPage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(api.listJobsPage).toHaveBeenCalledWith({ source: 'n8n', days: '3', search: 'acme' });
  });

  it('loadMore appends the next page using the cursor, then no-ops when exhausted', async () => {
    const store = create();
    await settle();
    api.listJobsPage.mockReturnValueOnce(of(page([job(3)], false, null)));
    await store.loadMore();
    expect(api.listJobsPage).toHaveBeenLastCalledWith({
      source: 'n8n',
      days: '3',
      before: 'cursor',
    });
    expect(store.allJobs().map((j) => j.id)).toEqual([1, 2, 3]);
    expect(store.hasMore()).toBe(false);
    api.listJobsPage.mockClear();
    await store.loadMore();
    expect(api.listJobsPage).not.toHaveBeenCalled();
  });

  it('sets loadError on failure, but not on an expired session', async () => {
    api.listJobsPage.mockReturnValue(throwError(() => new Error('boom')));
    const store = create();
    await settle();
    expect(store.loadError()).toBe(true);
    expect(store.finding().kind).toBe('error');

    api.listJobsPage.mockReturnValue(throwError(() => new ApiError('Session expired', 401)));
    store.loadError.set(false);
    await store.loadJobs();
    expect(store.loadError()).toBe(false);
  });

  it('patches a job locally and drops it from view when marked not interested', async () => {
    const store = create();
    await settle();
    await store.handleStatusChange(store.allJobs()[0], 'asked');
    expect(api.updateJob).toHaveBeenCalledWith(1, { status: 'asked' });
    expect(store.allJobs()[0].status).toBe('asked');

    store.handleSelect(store.allJobs()[0]);
    api.listJobsPage.mockClear();
    await store.handleStatusChange(store.allJobs()[0], 'not_interested');
    expect(store.selectedJobId()).toBeNull();
    expect(api.listJobsPage).toHaveBeenCalled();
  });

  it('handleJobSubmit creates or updates and closes the modal', async () => {
    const store = create();
    await settle();
    store.openAddModal();
    await store.handleJobSubmit({ company: 'New' });
    expect(api.createJob).toHaveBeenCalledWith({ company: 'New' });
    expect(store.jobModalOpen()).toBe(false);
    await store.handleJobSubmit({ id: 5, role: 'X' });
    expect(api.updateJob).toHaveBeenCalledWith(5, { role: 'X' });
  });

  it('delete confirms, clears selection and reloads', async () => {
    const store = create();
    await settle();
    store.handleSelect(store.allJobs()[0]);
    store.requestDelete(store.allJobs()[0]);
    await store.handleDeleteJob();
    expect(api.deleteJob).toHaveBeenCalledWith(1);
    expect(store.confirmJob()).toBeNull();
    expect(store.selectedJobId()).toBeNull();
  });

  it('tracks tailoring per job id and writes the result into the job', async () => {
    const store = create();
    await settle();
    api.tailor.mockReturnValue(of({ ok: true, latex: 'L', skillsMatch: ['a'], note: 'n' }));
    const p = store.handleTailor(1);
    expect(store.tailoringIds().has(1)).toBe(true);
    await p;
    expect(store.tailoringIds().size).toBe(0);
    expect(store.allJobs()[0]).toMatchObject({
      tailored_resume_latex: 'L',
      tailored_skills_match: ['a'],
      _tailor_note: 'n',
    });

    api.tailor.mockReturnValue(of({ ok: false }));
    await store.handleTailor(1);
    expect(store.tailorErrors()[1]).toBe('Claude did not return a resume.');

    api.tailor.mockReturnValue(throwError(() => new Error('net')));
    await store.handleTailor(2);
    expect(store.tailorErrors()[2]).toBe('the request did not reach the server.');
  });

  it('switching view via route resets selection and stage', async () => {
    const store = create();
    await settle();
    store.handleSelect(store.allJobs()[0]);
    store.status.set('applied');
    store.applyRoute('manual');
    expect(store.view()).toBe('manual');
    expect(store.selectedJobId()).toBeNull();
    expect(store.status()).toBe('all');
    store.applyRoute('resume');
    expect(store.resumeModalOpen()).toBe(true);
    expect(store.view()).toBe('manual');
  });

  it('handleSync reports done, reloads, then returns to idle', async () => {
    const store = create();
    await settle();
    api.listJobsPage.mockClear();
    const p = store.handleSync();
    expect(store.syncState()).toBe('busy');
    await p;
    expect(store.syncState()).toBe('done');
    expect(store.lastSynced()).not.toBeNull();
    expect(api.listJobsPage).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2500);
    expect(store.syncState()).toBe('idle');
  });

  it('pdf saved updates the matching job only when a job preview is open', async () => {
    const store = create();
    await settle();
    store.handleResumePdfGenerated(new Blob(), 'f.pdf', 'base');
    store.handlePdfSaved('x');
    expect(store.allJobs()[0].tailored_resume_latex).toBeNull();
    store.handleOpenPdfPreview(new Blob(), 'f.pdf', 'L', 1, 'Co1');
    store.handlePdfSaved('NEW');
    expect(store.allJobs()[0].tailored_resume_latex).toBe('NEW');
  });

  it('logout clears the session and goes to /login', async () => {
    const store = create();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    store.handleLogout();
    expect(TestBed.inject(AuthService).logout).toHaveBeenCalled();
    expect(nav).toHaveBeenCalledWith(['/login']);
  });
});
