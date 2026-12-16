import { TestBed } from '@angular/core/testing';
import { Job } from '../../../core/models/job.model';
import { JobList, sortJobs } from './job-list';

const mk = (id: number, company: string, created: string, posted: string | null = null): Job =>
  ({
    id,
    company,
    status: 'to_ask',
    source: 'n8n',
    created_at: created,
    date_posted: posted,
  }) as Job;

const today = new Date().toISOString();
const jobs = [
  mk(1, 'A', today, '2025-01-03T00:00:00Z'),
  mk(2, 'B', today, '2025-01-01T00:00:00Z'),
  mk(3, 'C', today, '2025-01-02T00:00:00Z'),
];

describe('JobList', () => {
  function setup(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(JobList);
    for (const [k, v] of Object.entries({ jobs, ...inputs })) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  const order = (el: HTMLElement) =>
    [...el.querySelectorAll('.job-company')].map((c) => c.textContent);

  it('sortJobs orders by posting date and keeps API order for added_desc', () => {
    expect(sortJobs(jobs, 'added_desc').map((j) => j.id)).toEqual([1, 2, 3]);
    expect(sortJobs(jobs, 'posted_asc').map((j) => j.id)).toEqual([2, 3, 1]);
    expect(sortJobs(jobs, 'posted_desc').map((j) => j.id)).toEqual([1, 3, 2]);
  });

  it('groups by added day and shows the end marker', () => {
    const { el } = setup({});
    expect(el.querySelectorAll('section').length).toBe(1);
    expect(el.querySelector('.day-head .num')?.textContent).toBe('3');
    expect(el.querySelector('.list-end')).not.toBeNull();
    expect(el.querySelector('.list-foot')).toBeNull();
  });

  it('uses a single run with a heading for posting sorts', () => {
    const { el } = setup({ sort: 'posted_asc' });
    expect(order(el)).toEqual(['B', 'C', 'A']);
    expect(el.querySelector('.day-head span')?.textContent).toBe('Oldest posting first');
  });

  it('renders skeleton rows while loading', () => {
    const { el } = setup({ loading: true });
    expect(el.querySelector('.job-scroll')?.getAttribute('aria-busy')).toBe('true');
    expect(el.querySelectorAll('.is-skeleton').length).toBe(6);
  });

  it('renders the error state and retries', () => {
    const { fixture, el } = setup({ error: true, lastLoaded: new Date(2025, 0, 1, 15, 5) });
    let retried = 0;
    fixture.componentInstance.retry.subscribe(() => retried++);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Last loaded');
    (el.querySelector('.link-btn') as HTMLButtonElement).click();
    expect(retried).toBe(1);
  });

  it('shows empty text when there are no jobs', () => {
    const { el } = setup({ jobs: [], emptyText: 'Nothing here' });
    expect(el.querySelector('.empty')?.textContent).toBe('Nothing here');
    expect(el.querySelector('.list-end')).toBeNull();
  });

  it('shows a load-more button that emits and disables while loading', () => {
    const { fixture, el } = setup({ hasMore: true });
    let more = 0;
    fixture.componentInstance.loadMore.subscribe(() => more++);
    const btn = el.querySelector('.list-foot button') as HTMLButtonElement;
    expect(btn.textContent?.trim()).toBe('Load 3 more days');
    btn.click();
    expect(more).toBe(1);
    fixture.componentRef.setInput('loadingMore', true);
    fixture.detectChanges();
    expect(btn.disabled).toBe(true);
    expect(btn.textContent?.trim()).toBe('Loading…');
  });

  it('marks the selected row and tailoring rows, and emits select', () => {
    const { fixture, el } = setup({ selectedJobId: 2, tailoringIds: new Set([3]) });
    const picked: number[] = [];
    fixture.componentInstance.select.subscribe((j) => picked.push(j.id));
    expect(el.querySelector('.job-row[aria-current="true"]')?.getAttribute('data-id')).toBe('2');
    expect(el.querySelectorAll('.job-busy').length).toBe(1);
    (el.querySelector('.job-row') as HTMLButtonElement).click();
    expect(picked).toEqual([1]);
  });
});
