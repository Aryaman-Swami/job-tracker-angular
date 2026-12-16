import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { Job, JobPage } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { JobsPage } from './jobs-page';

const mk = (id: number, status: Job['status']): Job =>
  ({
    id,
    company: `Co${id}`,
    role: 'Dev',
    status,
    source: 'n8n',
    job_ref_id: null,
    ats_score: null,
    created_at: new Date().toISOString(),
    date_posted: null,
  }) as Job;

describe('JobsPage', () => {
  const page: JobPage = {
    jobs: [mk(1, 'to_ask'), mk(2, 'applied')],
    hasMore: true,
    nextBefore: 'x',
  };
  let api: { listJobsPage: ReturnType<typeof vi.fn> };

  async function setup(p: JobPage = page) {
    api = { listJobsPage: vi.fn(() => of(p)) };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: JobsApiService, useValue: api },
      ],
    });
    const fixture = TestBed.createComponent(JobsPage);
    fixture.detectChanges();
    // The store reloads from a zero-delay timer; wait for it and the resolved request.
    await new Promise((r) => setTimeout(r, 20));
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('loads jobs through the store and renders the list, count and finding', async () => {
    const { el } = await setup();
    expect(api.listJobsPage).toHaveBeenCalled();
    expect(el.querySelector('h1')?.textContent).toContain('Scraped jobs');
    expect(el.querySelector('.h1-count')?.textContent).toBe('2');
    expect(el.querySelectorAll('.job-row[data-id]').length).toBe(2);
    expect(el.querySelector('.finding')?.textContent).toContain(
      '1 job is still to ask for a referral',
    );
    expect(el.querySelector('.list-foot')).not.toBeNull();
  });

  it('selecting a row marks it and "Show them" filters to the to-ask stage', async () => {
    const { fixture, el } = await setup();
    (el.querySelector('.job-row[data-id="2"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.job-row[aria-current="true"]')?.getAttribute('data-id')).toBe('2');
    expect(el.querySelector('.add-job')?.classList.contains('primary')).toBe(false);
    (el.querySelector('.finding .link-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain('To ask');
  });

  it('shows the empty message for an empty scraped list', async () => {
    const { el } = await setup({ jobs: [], hasMore: false, nextBefore: null });
    expect(el.querySelector('.empty')?.textContent).toContain('No jobs scraped in the last 3 days');
    expect(el.querySelector('.h1-count')?.textContent).toBe('0');
  });
});
