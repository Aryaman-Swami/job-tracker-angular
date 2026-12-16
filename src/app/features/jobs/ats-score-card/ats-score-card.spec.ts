import { TestBed } from '@angular/core/testing';
import { AtsResult } from '../../../core/models/job.model';
import { AtsScoreCard, clampPct } from './ats-score-card';

async function render(result: AtsResult, prevScore: number | null = null): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(AtsScoreCard);
  fixture.componentRef.setInput('result', result);
  fixture.componentRef.setInput('prevScore', prevScore);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('AtsScoreCard', () => {
  it('clamps percentages into 0-100', () => {
    expect(clampPct(150)).toBe(100);
    expect(clampPct(-5)).toBe(0);
    expect(clampPct('abc')).toBe(0);
  });

  it('shows the score, bar width and an improvement from the previous score', async () => {
    const el = await render({ score: 82 }, 70);
    expect(el.querySelector('.score')?.textContent).toBe('82');
    expect(el.querySelector('.score-change.up')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '+12 from 70',
    );
    expect((el.querySelector('.bullet-fill') as HTMLElement).style.width).toBe('82%');
    expect(el.querySelector('.bullet-prev')).toBeTruthy();
  });

  it('marks a drop as down and hides the tick without a previous score', async () => {
    const down = await render({ score: 60 }, 75);
    expect(down.querySelector('.score-change.down')?.textContent).toContain('−15');
    TestBed.resetTestingModule();
    const first = await render({ score: 60 });
    expect(first.querySelector('.score-change')).toBeNull();
    expect(first.querySelector('.bullet-prev')).toBeNull();
  });

  it('renders breakdown labels, keyword chips and suggestions', async () => {
    const el = await render({
      score: 70,
      breakdown: { keywords: 80, title_alignment: 55, custom: 10 },
      matched_keywords: ['Java'],
      missing_keywords: ['Kafka'],
      suggestions: ['Add metrics'],
    });
    const labels = [...el.querySelectorAll('.breakdown-label')].map((n) => n.textContent);
    expect(labels).toEqual(['Keyword match', 'Role alignment', 'custom']);
    expect(el.querySelector('.chip:not(.miss)')?.textContent).toBe('Java');
    expect(el.querySelector('.chip.miss')?.textContent).toBe('Kafka');
    expect(el.querySelector('.suggestions li')?.textContent).toBe('Add metrics');
  });
});
