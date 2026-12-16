import { TestBed } from '@angular/core/testing';
import { TailorSection } from './tailor-section';

function setup(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(TailorSection);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, component: fixture.componentInstance };
}

describe('TailorSection', () => {
  it('prompts to tailor when there is no result yet', async () => {
    const { fixture, el } = setup({ company: 'Acme' });
    await fixture.whenStable();
    expect(el.querySelector('.muted')?.textContent).toContain('Not tailored yet');
    expect(el.querySelector('.actions button')).toBeNull();
  });

  it('shows progress while tailoring and hides the LaTeX', async () => {
    const { fixture, el } = setup({ company: 'Acme', latex: '\\doc', tailoring: true });
    await fixture.whenStable();
    expect(el.querySelector('.job-busy')?.textContent).toContain('Tailoring your resume for Acme');
    expect(el.querySelector('pre')).toBeNull();
  });

  it('emits retry from the error line', async () => {
    const { fixture, el, component } = setup({ error: 'rate limited' });
    const retry = vi.fn();
    component.retry.subscribe(retry);
    await fixture.whenStable();
    expect(el.querySelector('.error-line')?.textContent).toContain(
      'Tailoring failed: rate limited',
    );
    (el.querySelector('.link-btn') as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledOnce();
  });

  it('shows LaTeX, matched skills and note, and emits generatePdf with the source', async () => {
    const { fixture, el, component } = setup({
      latex: '\\begin{document}',
      skillsMatch: ['Java', 'SQL'],
      note: 'Fit to 1 page',
    });
    const gen = vi.fn();
    component.generatePdf.subscribe(gen);
    await fixture.whenStable();
    expect([...el.querySelectorAll('.chip')].map((c) => c.textContent)).toEqual(['Java', 'SQL']);
    expect(el.querySelector('.notice')?.textContent).toBe('Fit to 1 page');
    expect(el.querySelector('pre.code')?.textContent).toBe('\\begin{document}');
    const pdfBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Generate PDF'),
    ) as HTMLButtonElement;
    pdfBtn.click();
    expect(gen).toHaveBeenCalledWith('\\begin{document}');
  });

  it('copies the LaTeX to the clipboard and shows Copied', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fixture, el } = setup({ latex: 'abc' });
    await fixture.whenStable();
    const copyBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Copy LaTeX'),
    ) as HTMLButtonElement;
    copyBtn.click();
    await fixture.whenStable();
    await Promise.resolve();
    await fixture.whenStable();
    expect(writeText).toHaveBeenCalledWith('abc');
    expect(el.textContent).toContain('Copied');
  });
});
