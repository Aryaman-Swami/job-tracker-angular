import { TestBed } from '@angular/core/testing';
import { Job } from '../../../core/models/job.model';
import { PipelineStrip } from './pipeline-strip';

const job = (id: number, status: Job['status']): Job => ({ id, status, company: 'C' }) as Job;

describe('PipelineStrip', () => {
  function setup(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(PipelineStrip);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const counts = () => [...el.querySelectorAll('.stage-count')].map((c) => c.textContent?.trim());
    return { fixture, el, counts };
  }

  it('counts every stage when all stages are selected', () => {
    const { counts, el } = setup({
      jobs: [job(1, 'to_ask'), job(2, 'to_ask'), job(3, 'applied')],
      status: 'all',
    });
    expect(counts()).toEqual(['3', '2', '0', '1', '0', '0']);
    expect(el.querySelectorAll('[role="tab"]').length).toBe(6);
    expect(el.querySelector('.stage-count.zero')).not.toBeNull();
  });

  it('shows a dash for stages that cannot be counted while one is selected', () => {
    const { counts } = setup({ jobs: [job(1, 'applied')], status: 'applied' });
    expect(counts()).toEqual(['-', '-', '-', '1', '-', '-']);
  });

  it('shows dashes on error and skeletons while loading', () => {
    expect(
      setup({ jobs: [], error: true })
        .counts()
        .every((c) => c === '-'),
    ).toBe(true);
    expect(setup({ jobs: [], loading: true }).el.querySelectorAll('.skeleton').length).toBe(6);
  });

  it('emits the clicked stage and supports arrow-key navigation', () => {
    const { fixture, el } = setup({ jobs: [], status: 'all' });
    const emitted: string[] = [];
    fixture.componentInstance.statusChange.subscribe((s) => emitted.push(s));
    (el.querySelectorAll('[role="tab"]')[2] as HTMLButtonElement).click();
    el.querySelector('[role="tablist"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    el.querySelector('[role="tablist"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    );
    expect(emitted).toEqual(['asked', 'declined', 'declined']);
  });
});
