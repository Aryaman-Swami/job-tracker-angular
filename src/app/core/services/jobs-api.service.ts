import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  Observable,
  catchError,
  exhaustMap,
  filter,
  fromEvent,
  map,
  merge,
  of,
  takeWhile,
  throwError,
  timeout,
  timer,
} from 'rxjs';
import {
  ApiError,
  AtsFeedback,
  AtsRunResponse,
  Job,
  JobInput,
  JobPage,
  JobQuery,
  PdfCheckResult,
  PersistedAtsResponse,
  ResumeResponse,
  SaveLatexResponse,
  SyncResult,
  TailorResult,
} from '../models/job.model';
import { BACKEND_URL } from '../tokens/backend-url';

const JOBS = '/api/jobs';
export const POLL_INTERVAL_MS = 3000;
export const POLL_DEADLINE_MS = 10 * 60 * 1000;

interface TaskStatus<T> {
  done: boolean;
  status?: number;
  body?: T;
}

/** Mirrors api.js. Auth headers are added by the auth interceptor. */
@Injectable({ providedIn: 'root' })
export class JobsApiService {
  private readonly http = inject(HttpClient);
  private readonly backend = inject(BACKEND_URL);
  private readonly doc = inject(DOCUMENT);

  listJobs(params: JobQuery): Observable<Job[]> {
    return this.http.get<Job[]>(JOBS, { params: new HttpParams({ fromObject: params }) });
  }

  /** One page of jobs covering `days` distinct days. */
  listJobsPage(params: JobQuery): Observable<JobPage> {
    return this.http
      .get<Job[]>(JOBS, { params: new HttpParams({ fromObject: params }), observe: 'response' })
      .pipe(
        map((res: HttpResponse<Job[]>) => ({
          jobs: res.body ?? [],
          hasMore: res.headers.get('X-Has-More') === 'true',
          nextBefore: res.headers.get('X-Next-Before'),
        })),
      );
  }

  createJob(body: JobInput): Observable<Job> {
    return this.http.post<Job>(JOBS, body);
  }

  updateJob(id: number, body: JobInput): Observable<Job> {
    return this.http.patch<Job>(`${JOBS}/${id}`, body);
  }

  deleteJob(id: number): Observable<void> {
    return this.http.delete(`${JOBS}/${id}`, { responseType: 'text' }).pipe(map(() => undefined));
  }

  getResume(): Observable<ResumeResponse> {
    return this.http.get<ResumeResponse>('/api/resume');
  }

  saveResume(content: string): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>('/api/resume', { content });
  }

  tailor(id: number, atsFeedback?: AtsFeedback): Observable<TailorResult> {
    return this.runAsync<TailorResult>(`tailor/${id}`, atsFeedback ? { atsFeedback } : {});
  }

  saveTailoredLatex(id: number, latex: string): Observable<SaveLatexResponse> {
    return this.http.post<SaveLatexResponse>(`/api/tailor/${id}/latex`, { latex });
  }

  runAtsScore(id: number): Observable<AtsRunResponse> {
    return this.runAsync<AtsRunResponse>(`ats-score/${id}`, {});
  }

  getPersistedAtsScore(id: number): Observable<PersistedAtsResponse> {
    return this.http.get<PersistedAtsResponse>(`/api/ats-score/${id}`);
  }

  checkPdfText(id: number): Observable<PdfCheckResult> {
    return this.http
      .post<PdfCheckResult>(`/api/pdf-check/${id}`, null)
      .pipe(this.recoverBody<PdfCheckResult>());
  }

  generatePdf(latex: string, filename: string): Observable<Blob> {
    return this.http.post(`${this.backend}/api/pdf`, { latex, filename }, { responseType: 'blob' });
  }

  sync(): Observable<SyncResult> {
    return this.http.post<SyncResult>('/api/sync', null).pipe(this.recoverBody<SyncResult>());
  }

  /** Non-2xx responses whose JSON body is the payload ({ok:false,error}) resolve instead of throwing. */
  private recoverBody<T>(): (source: Observable<T>) => Observable<T> {
    return (source) =>
      source.pipe(
        catchError((err: unknown) =>
          err instanceof ApiError &&
          err.status > 0 &&
          err.status !== 401 &&
          err.body &&
          typeof err.body === 'object'
            ? of(err.body as T)
            : throwError(() => err),
        ),
      );
  }

  /**
   * Starts a long Claude-backed job and polls for the result instead of holding one HTTP
   * connection open. Failed polls are retried (a screen-off blip), and a poll fires
   * immediately when the tab becomes visible again.
   */
  private runAsync<T>(path: string, body: object): Observable<T> {
    return this.http
      .post<{ taskId: string }>(`${this.backend}/api/async/${path}`, body)
      .pipe(exhaustMap(({ taskId }) => this.poll<T>(taskId)));
  }

  private poll<T>(taskId: string): Observable<T> {
    const visible$ = fromEvent(this.doc, 'visibilitychange').pipe(
      filter(() => this.doc.visibilityState === 'visible'),
    );
    return merge(timer(0, POLL_INTERVAL_MS), visible$).pipe(
      exhaustMap(() => {
        return this.http.get<TaskStatus<T>>(`${this.backend}/api/async/task/${taskId}`).pipe(
          catchError((err: unknown) => {
            if (err instanceof ApiError && err.status === 404)
              return throwError(() => new Error('Task expired'));
            if (err instanceof ApiError && err.status === 401) return throwError(() => err);
            return of<TaskStatus<T> | null>(null); // network blip: keep trying
          }),
        );
      }),
      takeWhile((res) => !res?.done, true),
      filter((res): res is TaskStatus<T> => !!res?.done),
      map((res) => res.body as T),
      timeout({
        first: POLL_DEADLINE_MS,
        with: () => throwError(() => new Error('Timed out waiting for result')),
      }),
    );
  }
}
