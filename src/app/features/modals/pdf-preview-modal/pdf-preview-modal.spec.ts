import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { MediaQueryService } from '../../../core/services/media-query';
import { signal } from '@angular/core';
import { PdfPreviewModal } from './pdf-preview-modal';

function setup(api: Partial<Record<keyof JobsApiService, unknown>> = {}, compact = false) {
  TestBed.configureTestingModule({
    providers: [
      { provide: JobsApiService, useValue: api },
      { provide: MediaQueryService, useValue: { matches: () => signal(compact).asReadonly() } },
    ],
  });
  const fixture = TestBed.createComponent(PdfPreviewModal);
  const ref = fixture.componentRef;
  ref.setInput('open', true);
  ref.setInput('pdfBlob', new Blob(['%PDF']));
  ref.setInput('initialLatex', '\\old');
  ref.setInput('filename', 'Resume_Acme.pdf');
  ref.setInput('jobId', 5);
  ref.setInput('company', 'Acme');
  const saved = vi.fn();
  fixture.componentInstance.saved.subscribe(saved);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, saved, ref };
}

describe('PdfPreviewModal', () => {
  let create: ReturnType<typeof vi.fn>;
  let revoke: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    let n = 0;
    create = vi.fn(() => `blob:test/${++n}`);
    revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  });

  it('shows the title, filename, LaTeX source and a PDF frame backed by an object URL', async () => {
    const { fixture, el } = setup();
    await fixture.whenStable();
    expect(el.querySelector('#pdf-title')?.textContent).toBe('Tailored resume for Acme');
    expect(el.querySelector('.sub')?.textContent).toBe('Resume_Acme.pdf');
    expect((el.querySelector('#pdf-latex') as HTMLTextAreaElement).value).toBe('\\old');
    expect(create).toHaveBeenCalledOnce();
    expect(el.querySelector('iframe.pdf-frame')?.getAttribute('src')).toBe('blob:test/1');
  });

  it('revokes the object URL when closed and when destroyed', async () => {
    const { fixture, ref } = setup();
    await fixture.whenStable();
    ref.setInput('open', false);
    await fixture.whenStable();
    expect(revoke).toHaveBeenCalledWith('blob:test/1');
    ref.setInput('open', true);
    await fixture.whenStable();
    expect(create).toHaveBeenCalledTimes(2);
    fixture.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:test/2');
  });

  it('saves, recompiles, swaps the PDF URL (revoking the old one) and emits saved', async () => {
    const generatePdf = vi.fn(() => of(new Blob(['new'])));
    const saveTailoredLatex = vi.fn(() => of({ ok: true }));
    const { fixture, el, saved } = setup({ generatePdf, saveTailoredLatex });
    await fixture.whenStable();
    const ta = el.querySelector('#pdf-latex') as HTMLTextAreaElement;
    ta.value = '\\new';
    ta.dispatchEvent(new Event('input'));
    (el.querySelector('.pdf-pane-head button') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(saved).toHaveBeenCalledWith('\\new'));
    expect(generatePdf).toHaveBeenCalledWith('\\new', 'Aryaman_Swami_Resume_Acme');
    expect(saveTailoredLatex).toHaveBeenCalledWith(5, '\\new');
    expect(revoke).toHaveBeenCalledWith('blob:test/1');
    await fixture.whenStable();
    expect(el.querySelector('iframe')?.getAttribute('src')).toBe('blob:test/2');
  });

  it('reports a recompile failure but still saves the LaTeX', async () => {
    const body = new Blob([JSON.stringify({ error: 'Missing $ inserted' })]);
    const { ApiError } = await import('../../../core/models/job.model');
    const { fixture, el, saved } = setup({
      generatePdf: () => throwError(() => new ApiError('x', 500, body)),
      saveTailoredLatex: () => of({ ok: true }),
    });
    await fixture.whenStable();
    (el.querySelector('.pdf-pane-head button') as HTMLButtonElement).click();
    await vi.waitFor(() =>
      expect(el.querySelector('.modal-error .error-line')?.textContent).toBe('Missing $ inserted'),
    );
    expect(saved).toHaveBeenCalledOnce();
  });

  it('uses tabs and a footer on compact screens, hiding the inactive pane', async () => {
    const { fixture, el } = setup({}, true);
    await fixture.whenStable();
    const panes = el.querySelectorAll<HTMLElement>('.pdf-pane');
    expect(el.querySelector('.pdf-tabs')).toBeTruthy();
    expect(panes[0].hidden).toBe(false);
    expect(panes[1].hidden).toBe(true);
    (el.querySelectorAll('.pdf-tab')[1] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(panes[0].hidden).toBe(true);
    expect(panes[1].hidden).toBe(false);
    expect(el.querySelector('.modal-foot')).toBeTruthy();
  });
});
