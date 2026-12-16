import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { Job, SyncResult, TailorResult } from '../models/job.model';
import { BACKEND_URL } from '../tokens/backend-url';
import { JobsApiService, POLL_DEADLINE_MS, POLL_INTERVAL_MS } from './jobs-api.service';

const BASE = 'https://backend.test';

describe('JobsApiService', () => {
  let api: JobsApiService;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: BACKEND_URL, useValue: BASE },
      ],
    });
    api = TestBed.inject(JobsApiService);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('listJobsPage reads paging headers', () => {
    let page: unknown;
    api.listJobsPage({ source: 'n8n', days: '3' }).subscribe((p) => (page = p));
    const req = ctrl.expectOne((r) => r.url === '/api/jobs');
    expect(req.request.params.get('source')).toBe('n8n');
    req.flush([{ id: 1 }] as Job[], {
      headers: { 'X-Has-More': 'true', 'X-Next-Before': '2026-01-01' },
    });
    expect(page).toEqual({ jobs: [{ id: 1 }], hasMore: true, nextBefore: '2026-01-01' });
  });

  it('sync resolves with the body of a failed run instead of throwing', () => {
    let res: SyncResult | undefined;
    api.sync().subscribe((r) => (res = r));
    ctrl
      .expectOne('/api/sync')
      .flush({ ok: false, error: 'x' }, { status: 500, statusText: 'err' });
    expect(res).toEqual({ ok: false, error: 'x' });
  });

  it('tailor starts a task, keeps polling through blips, and resolves with the task body', async () => {
    let result: TailorResult | undefined;
    api.tailor(7, { missing_keywords: ['k8s'] }).subscribe((r) => (result = r));

    const start = ctrl.expectOne(`${BASE}/api/async/tailor/7`);
    expect(start.request.body).toEqual({ atsFeedback: { missing_keywords: ['k8s'] } });
    start.flush({ taskId: 't1' });

    await vi.advanceTimersByTimeAsync(0);
    ctrl.expectOne(`${BASE}/api/async/task/t1`).flush({ done: false });

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    // a failed poll (network blip) is swallowed and retried
    ctrl.expectOne(`${BASE}/api/async/task/t1`).error(new ProgressEvent('error'));
    expect(result).toBeUndefined();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    ctrl
      .expectOne(`${BASE}/api/async/task/t1`)
      .flush({ done: true, body: { ok: true, latex: 'L' } });
    expect(result).toEqual({ ok: true, latex: 'L' });

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    ctrl.expectNone(`${BASE}/api/async/task/t1`); // polling stopped
  });

  it('polls immediately when the tab becomes visible again', async () => {
    api.runAtsScore(3).subscribe();
    ctrl.expectOne(`${BASE}/api/async/ats-score/3`).flush({ taskId: 't2' });
    await vi.advanceTimersByTimeAsync(0);
    ctrl.expectOne(`${BASE}/api/async/task/t2`).flush({ done: false });

    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    ctrl.expectOne(`${BASE}/api/async/task/t2`).flush({ done: false });
  });

  it('fails with "Task expired" on a 404 poll', async () => {
    let err: Error | undefined;
    api.tailor(1).subscribe({ error: (e: Error) => (err = e) });
    ctrl.expectOne(`${BASE}/api/async/tailor/1`).flush({ taskId: 't3' });
    await vi.advanceTimersByTimeAsync(0);
    ctrl.expectOne(`${BASE}/api/async/task/t3`).flush({}, { status: 404, statusText: 'Not Found' });
    expect(err?.message).toBe('Task expired');
  });

  it('gives up after the deadline', async () => {
    let err: Error | undefined;
    api.tailor(1).subscribe({ error: (e: Error) => (err = e) });
    ctrl.expectOne(`${BASE}/api/async/tailor/1`).flush({ taskId: 't4' });
    await vi.advanceTimersByTimeAsync(0);
    ctrl.expectOne(`${BASE}/api/async/task/t4`).flush({ done: false });
    await vi.advanceTimersByTimeAsync(POLL_DEADLINE_MS + 1);
    expect(err?.message).toBe('Timed out waiting for result');
  });
});
