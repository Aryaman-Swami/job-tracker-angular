import { TestBed } from '@angular/core/testing';
import { Job } from '../../../core/models/job.model';
import { JobCard } from './job-card';

const base = {
  id: 7,
  company: 'Acme',
  role: 'Engineer',
  status: 'to_ask',
  source: 'n8n',
  job_ref_id: 'R-1',
  ats_score: 82,
  date_posted: null,
  created_at: new Date().toISOString(),
} as Job;

describe('JobCard', () => {
  function setup(job: Job, extra: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(JobCard);
    fixture.componentRef.setInput('job', job);
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('renders company, ref, role and match score', () => {
    const { el } = setup(base);
    expect(el.querySelector('.job-company')?.textContent).toBe('Acme');
    expect(el.querySelector('.job-ref')?.textContent).toBe('#R-1');
    expect(el.querySelector('.job-role')?.textContent).toBe('Engineer');
    expect(el.querySelector('.job-match')?.textContent?.trim()).toBe('Match 82');
    expect(el.querySelector('.pill')).not.toBeNull();
  });

  it('falls back to dashes and hides the ref when missing', () => {
    const { el } = setup({ ...base, role: null, ats_score: null, job_ref_id: null });
    expect(el.querySelector('.job-role')?.textContent).toBe('-');
    expect(el.querySelector('.job-match .dash')).not.toBeNull();
    expect(el.querySelector('.job-ref')).toBeNull();
  });

  it('shows the tailoring state instead of the stage pill', () => {
    const { el } = setup(base, { tailoring: true });
    expect(el.querySelector('.job-busy')?.textContent).toContain('Tailoring');
    expect(el.querySelector('.pill')).toBeNull();
  });

  it('marks selection and emits select with the job', () => {
    const { fixture, el } = setup(base, { selected: true });
    const picked: Job[] = [];
    fixture.componentInstance.select.subscribe((j) => picked.push(j));
    const btn = el.querySelector('button') as HTMLButtonElement;
    expect(btn.getAttribute('aria-current')).toBe('true');
    btn.click();
    expect(picked).toEqual([base]);
  });
});
