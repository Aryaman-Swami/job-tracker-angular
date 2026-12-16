import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Job } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { DetailPanel, JobUpdate, StatusChange, TailorRequest, detailRows } from './detail-panel';
import { makeJob } from './job.fixture';

function setup(job: Job | null, api: Partial<Record<keyof JobsApiService, unknown>> = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: JobsApiService, useValue: api }] });
  const fixture = TestBed.createComponent(DetailPanel);
  fixture.componentRef.setInput('job', job);
  const c = fixture.componentInstance;
  const spies = {
    close: vi.fn(),
    tailor: vi.fn<(r: TailorRequest) => void>(),
    jobUpdated: vi.fn<(u: JobUpdate) => void>(),
    statusChange: vi.fn<(s: StatusChange) => void>(),
    edit: vi.fn(),
    del: vi.fn(),
  };
  c.close.subscribe(spies.close);
  c.tailor.subscribe(spies.tailor);
  c.jobUpdated.subscribe(spies.jobUpdated);
  c.statusChange.subscribe(spies.statusChange);
  c.edit.subscribe(spies.edit);
  c.delete.subscribe(spies.del);
  const el = fixture.nativeElement as HTMLElement;
  const btn = (text: string): HTMLButtonElement =>
    [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    ) as HTMLButtonElement;
  return { fixture, el, spies, btn };
}

describe('detailRows', () => {
  it('uses dashes for missing values and formats present ones', () => {
    const rows = detailRows(
      makeJob({ contact_name: null, linkedin_profile_url: 'https://l/in/x', job_ref_id: null }),
    );
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel['Referral']).toMatchObject({ kind: 'pill', value: 'Needed' });
    expect(byLabel['Contact'].kind).toBe('dash');
    expect(byLabel['Email']).toMatchObject({ kind: 'email', href: 'mailto:jane@acme.com' });
    expect(byLabel['LinkedIn']).toMatchObject({ kind: 'link', href: 'https://l/in/x' });
    expect(byLabel['Source'].value).toBe('Added by me');
    expect(byLabel['Posted']).toMatchObject({ kind: 'muted', value: 'Not given' });
    expect(byLabel['Job ID'].kind).toBe('dash');
  });
});

describe('DetailPanel', () => {
  it('shows the empty state without a job', async () => {
    const { fixture, el } = setup(null);
    await fixture.whenStable();
    expect(el.querySelector('.detail-empty')?.textContent).toContain('Choose a job');
  });

  it('renders the header and wires the action buttons', async () => {
    const job = makeJob();
    const { fixture, el, spies, btn } = setup(job);
    await fixture.whenStable();
    expect(el.querySelector('.job-title')?.textContent).toBe('Acme Corp');
    expect(el.querySelector('.initials')?.textContent).toBe('AC');
    btn('Tailor resume').click();
    btn('Edit').click();
    btn('Delete').click();
    expect(spies.tailor).toHaveBeenCalledWith({ jobId: 7, atsFeedback: null });
    expect(spies.edit).toHaveBeenCalledWith(job);
    expect(spies.del).toHaveBeenCalledWith(job);
    expect((el.querySelector('a.btn') as HTMLAnchorElement).href).toBe('https://acme.com/jobs/1');
  });

  it('labels the tailor button by state', async () => {
    const { fixture, btn } = setup(makeJob({ tailored_resume_latex: '\\x' }));
    await fixture.whenStable();
    expect(btn('Tailor again').disabled).toBe(false);
    fixture.componentRef.setInput('tailoring', true);
    await fixture.whenStable();
    expect(btn('Tailoring…').disabled).toBe(true);
  });

  it('emits statusChange from the stage select and from Mark as asked', async () => {
    const job = makeJob({ status: 'to_ask' });
    const { fixture, el, spies, btn } = setup(job);
    await fixture.whenStable();
    const select = el.querySelector('select.stage-select') as HTMLSelectElement;
    expect(select.value).toBe('to_ask');
    select.value = 'applied';
    select.dispatchEvent(new Event('change'));
    expect(spies.statusChange).toHaveBeenCalledWith({ job, status: 'applied' });
    btn('Mark as asked').click();
    expect(spies.statusChange).toHaveBeenLastCalledWith({ job, status: 'asked' });
  });

  it('seeds the match score from the job and resets it when another job opens', async () => {
    const { fixture, el } = setup(makeJob({ ats_score: 77, ats_missing_keywords: ['Go'] }));
    await fixture.whenStable();
    expect(el.querySelector('.score')?.textContent).toBe('77');
    fixture.componentRef.setInput('job', makeJob({ id: 8, ats_score: null }));
    await fixture.whenStable();
    expect(el.querySelector('.score')).toBeNull();
    expect(el.textContent).toContain('No match score yet');
  });

  it('runs the ATS check, shows the new score with the previous one, and emits jobUpdated', async () => {
    const runAtsScore = vi.fn(() =>
      of({
        ok: true,
        score: 90,
        matched_keywords: ['Java'],
        missing_keywords: [],
        suggestions: [],
      }),
    );
    const { fixture, el, spies, btn } = setup(makeJob({ ats_score: 70 }), { runAtsScore });
    await fixture.whenStable();
    btn('Re-run').click();
    await fixture.whenStable();
    expect(runAtsScore).toHaveBeenCalledWith(7);
    expect(el.querySelector('.score')?.textContent).toBe('90');
    expect(el.querySelector('.score-change.up')?.textContent).toContain('+20 from 70');
    expect(spies.jobUpdated).toHaveBeenCalledWith({
      jobId: 7,
      patch: expect.objectContaining({ ats_score: 90, ats_matched_keywords: ['Java'] }),
    });
  });

  it('shows the ATS failure from the server', async () => {
    const runAtsScore = vi.fn(() => of({ ok: false, error: 'the analysis did not finish.' }));
    const { fixture, el, btn } = setup(makeJob(), { runAtsScore });
    await fixture.whenStable();
    btn('Run ATS check').click();
    await fixture.whenStable();
    expect(el.textContent).toContain('ATS check failed: the analysis did not finish.');
  });

  it('opens the PDF preview with the compiled blob', async () => {
    const blob = new Blob(['pdf']);
    const generatePdf = vi.fn(() => of(blob));
    const { fixture, btn } = setup(makeJob({ tailored_resume_latex: '\\tex' }), { generatePdf });
    const open = vi.fn();
    fixture.componentInstance.openPdfPreview.subscribe(open);
    await fixture.whenStable();
    btn('Generate PDF').click();
    await fixture.whenStable();
    expect(generatePdf).toHaveBeenCalledWith('\\tex', 'Aryaman_Swami_Resume_Acme_Corp');
    expect(open).toHaveBeenCalledWith({
      blob,
      filename: 'Aryaman_Swami_Resume_Acme_Corp.pdf',
      latex: '\\tex',
      jobId: 7,
      company: 'Acme Corp',
    });
  });

  it('as an overlay locks the body and closes on Escape (after the exit animation)', async () => {
    vi.useFakeTimers();
    try {
      const { fixture, el, spies } = setup(makeJob());
      fixture.componentRef.setInput('overlay', true);
      TestBed.tick();
      expect(document.body.classList.contains('has-overlay')).toBe(true);
      expect(el.querySelector('aside')?.classList.contains('open')).toBe(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      TestBed.tick();
      expect(
        el.querySelector('aside')?.classList.contains('closing') ||
          spies.close.mock.calls.length > 0,
      ).toBe(true);
      vi.advanceTimersByTime(300);
      expect(spies.close).toHaveBeenCalledOnce();
      fixture.destroy();
      expect(document.body.classList.contains('has-overlay')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
