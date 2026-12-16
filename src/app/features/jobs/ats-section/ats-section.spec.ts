import { TestBed } from '@angular/core/testing';
import { JobsApiService } from '../../../core/services/jobs-api.service';
import { AtsSection } from './ats-section';

function setup(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({
    providers: [{ provide: JobsApiService, useValue: { checkPdfText: vi.fn() } }],
  });
  const fixture = TestBed.createComponent(AtsSection);
  fixture.componentRef.setInput('jobId', 1);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  return {
    fixture,
    el: fixture.nativeElement as HTMLElement,
    component: fixture.componentInstance,
  };
}
const btn = (el: HTMLElement, text: string): HTMLButtonElement =>
  [...el.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLButtonElement;

describe('AtsSection', () => {
  it('offers to run the check when there is no result and emits run', async () => {
    const { fixture, el, component } = setup({});
    const run = vi.fn();
    component.run.subscribe(run);
    await fixture.whenStable();
    expect(el.textContent).toContain('No match score yet');
    btn(el, 'Run ATS check').click();
    expect(run).toHaveBeenCalledOnce();
  });

  it('shows the error with a retry that re-runs', async () => {
    const { fixture, el, component } = setup({ error: 'timed out' });
    const run = vi.fn();
    component.run.subscribe(run);
    await fixture.whenStable();
    expect(el.querySelector('.error-line')?.textContent).toContain('ATS check failed: timed out');
    (el.querySelector('.link-btn') as HTMLButtonElement).click();
    expect(run).toHaveBeenCalledOnce();
  });

  it('emits the gaps plus trimmed extra instructions', async () => {
    const { fixture, el, component } = setup({
      atsResult: { score: 55, missing_keywords: ['Kafka'], suggestions: ['Add metrics'] },
    });
    const apply = vi.fn();
    component.applyGaps.subscribe(apply);
    await fixture.whenStable();
    expect(el.querySelector('app-ats-score-card')).toBeTruthy();
    const ta = el.querySelector('textarea') as HTMLTextAreaElement;
    ta.value = '  keep it formal  ';
    ta.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    btn(el, 'Tailor with these gaps').click();
    expect(apply).toHaveBeenCalledWith({
      missing_keywords: ['Kafka'],
      suggestions: ['Add metrics'],
      extra_instructions: 'keep it formal',
    });
  });

  it('disables applying when nothing is missing, and while tailoring', async () => {
    const { fixture, el } = setup({
      atsResult: { score: 95, missing_keywords: [], suggestions: [] },
    });
    await fixture.whenStable();
    expect(btn(el, 'Tailor with these gaps').disabled).toBe(true);
    expect(el.textContent).toContain('found no missing keywords');

    fixture.componentRef.setInput('atsResult', { score: 50, missing_keywords: ['x'] });
    fixture.componentRef.setInput('tailoring', true);
    await fixture.whenStable();
    expect(btn(el, 'Tailor with these gaps').disabled).toBe(true);
  });
});
