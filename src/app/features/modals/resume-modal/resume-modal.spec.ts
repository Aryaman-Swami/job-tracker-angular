import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ApiError, PdfPreview } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { ResumeModal } from './resume-modal';

function setup(api: Partial<Record<keyof JobsApiService, unknown>>) {
  TestBed.configureTestingModule({ providers: [{ provide: JobsApiService, useValue: api }] });
  const fixture = TestBed.createComponent(ResumeModal);
  fixture.componentRef.setInput('open', true);
  const el = fixture.nativeElement as HTMLElement;
  const close = vi.fn();
  const generated = vi.fn<(p: PdfPreview) => void>();
  fixture.componentInstance.close.subscribe(close);
  fixture.componentInstance.generatePdf.subscribe(generated);
  const btn = (text: string): HTMLButtonElement =>
    [...el.querySelectorAll('.modal-foot button')].find((b) =>
      b.textContent?.trim().includes(text),
    ) as HTMLButtonElement;
  return { fixture, el, close, generated, btn };
}

describe('ResumeModal', () => {
  it('loads the base resume when opened and keeps the field read-only while loading', async () => {
    const res = new Subject<{ content: string }>();
    const getResume = vi.fn(() => res as Observable<{ content: string }>);
    const { fixture, el } = setup({ getResume });
    await fixture.whenStable();
    const ta = el.querySelector('textarea') as HTMLTextAreaElement;
    expect(getResume).toHaveBeenCalledOnce();
    expect(ta.readOnly).toBe(true);
    res.next({ content: '\\documentclass{article}' });
    res.complete();
    await fixture.whenStable();
    expect(ta.readOnly).toBe(false);
    expect(ta.value).toBe('\\documentclass{article}');
  });

  it('shows an error when loading fails', async () => {
    const { fixture, el } = setup({ getResume: () => throwError(() => new Error('x')) });
    await fixture.whenStable();
    expect(el.querySelector('.error-line')?.textContent).toContain(
      'Could not load your base resume',
    );
  });

  it('saves the edited content and reports Saved', async () => {
    const saveResume = vi.fn(() => of({ ok: true }));
    const { fixture, el, btn } = setup({ getResume: () => of({ content: 'a' }), saveResume });
    await fixture.whenStable();
    const ta = el.querySelector('textarea') as HTMLTextAreaElement;
    ta.value = 'edited';
    ta.dispatchEvent(new Event('input'));
    btn('Save resume').click();
    await fixture.whenStable();
    expect(saveResume).toHaveBeenCalledWith('edited');
    expect(btn('Saved')).toBeTruthy();
  });

  it('compiles the PDF, closes, and hands the blob to the parent', async () => {
    const blob = new Blob(['pdf']);
    const generatePdf = vi.fn(() => of(blob));
    const { fixture, close, generated, btn } = setup({
      getResume: () => of({ content: 'tex' }),
      generatePdf,
    });
    await fixture.whenStable();
    btn('Generate PDF').click();
    await fixture.whenStable();
    expect(generatePdf).toHaveBeenCalledWith('tex', 'Aryaman_Swami_Resume');
    expect(close).toHaveBeenCalledOnce();
    expect(generated).toHaveBeenCalledWith({
      blob,
      filename: 'Aryaman_Swami_Resume.pdf',
      latex: 'tex',
      jobId: null,
      company: null,
    });
  });

  it('shows the compiler message when the PDF fails', async () => {
    const body = new Blob([JSON.stringify({ error: 'Undefined control sequence' })]);
    const { fixture, el, close, btn } = setup({
      getResume: () => of({ content: 'tex' }),
      generatePdf: () => throwError(() => new ApiError('Request failed (500)', 500, body)),
    });
    await fixture.whenStable();
    btn('Generate PDF').click();
    await vi.waitFor(() =>
      expect(el.querySelector('.error-line')?.textContent).toBe('Undefined control sequence'),
    );
    expect(close).not.toHaveBeenCalled();
  });

  it('disables Generate PDF with no content', async () => {
    const { fixture, btn } = setup({ getResume: () => of({ content: '' }) });
    await fixture.whenStable();
    expect(btn('Generate PDF').disabled).toBe(true);
  });
});
