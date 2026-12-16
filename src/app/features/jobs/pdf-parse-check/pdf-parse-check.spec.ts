import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PdfCheckResult } from '../../../core/models/job.model';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { PdfParseCheck } from './pdf-parse-check';

function setup(response: unknown) {
  const checkPdfText = vi.fn(() => response as ReturnType<JobsApiService['checkPdfText']>);
  TestBed.configureTestingModule({
    providers: [{ provide: JobsApiService, useValue: { checkPdfText } }],
  });
  const fixture = TestBed.createComponent(PdfParseCheck);
  fixture.componentRef.setInput('jobId', 3);
  const el = fixture.nativeElement as HTMLElement;
  const run = async (): Promise<void> => {
    (el.querySelector('button.btn') as HTMLButtonElement).click();
    await fixture.whenStable();
  };
  return { fixture, el, checkPdfText, run };
}

describe('PdfParseCheck', () => {
  it('runs the check for the job and lists results and lost keywords', async () => {
    const data: PdfCheckResult = {
      ok: true,
      passed: false,
      checks: [
        { name: 'Text layer', ok: true, detail: 'found' },
        { name: 'Columns', ok: false, detail: 'two columns' },
      ],
      keywords_lost_in_pdf: ['Kafka', 'Go'],
    };
    const { el, checkPdfText, run } = setup(of(data));
    await run();
    expect(checkPdfText).toHaveBeenCalledWith(3);
    expect(el.querySelector('strong')?.textContent).toBe('A parser may misread this resume.');
    expect([...el.querySelectorAll('li')].map((l) => l.textContent?.trim())).toEqual([
      '✓ Text layer: found',
      '✗ Columns: two columns',
    ]);
    expect(el.textContent).toContain('Kafka, Go');
    expect(el.querySelector('button.btn')?.textContent?.trim()).toBe('Re-run');
  });

  it('shows the server error when the check reports ok: false', async () => {
    const { el, run } = setup(of({ ok: false, error: 'No resume' }));
    await run();
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('No resume');
  });

  it('shows a fallback when the request throws', async () => {
    const { el, run } = setup(throwError(() => new Error('boom')));
    await run();
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('boom');
  });
});
