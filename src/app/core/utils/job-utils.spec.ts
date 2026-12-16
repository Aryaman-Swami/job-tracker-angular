import { vi } from 'vitest';
import { Job } from '../models/job.model';
import {
  PIPELINE_STAGES,
  STATUS_OPTIONS,
  addedDayLabel,
  buildReferralTemplate,
  buildResumeFilename,
  companyTint,
  dayKey,
  initials,
  postedAgo,
  postedInfo,
  postedShort,
  postedTime,
  scoreClass,
  sourceLabel,
} from './job-utils';

const NOW = new Date('2026-06-15T12:00:00Z');
const ago = (ms: number): string => new Date(NOW.getTime() - ms).toISOString();
const MIN = 6e4;
const HOUR = 36e5;

describe('job-utils', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('initials takes the first letters of two words', () => {
    expect(initials('Northwind Payments')).toBe('NP');
    expect(initials('  acme-corp ')).toBe('AC');
    expect(initials('')).toBe('?');
  });

  it('postedShort formats minutes, hours, days and just now', () => {
    expect(postedShort({ date_posted: ago(10_000), created_at: null })).toBe('Just now');
    expect(postedShort({ date_posted: ago(9 * MIN), created_at: null })).toBe('9 min');
    expect(postedShort({ date_posted: ago(5 * HOUR), created_at: null })).toBe('5 h');
    expect(postedShort({ date_posted: ago(48 * HOUR), created_at: null })).toBe('2 d');
    expect(postedShort({ date_posted: null, created_at: null })).toBeNull();
  });

  it('postedAgo names the baseline (posted vs scraped)', () => {
    expect(postedAgo({ date_posted: ago(59 * MIN), created_at: null })).toBe('posted 59 min ago');
    expect(postedAgo({ date_posted: null, created_at: ago(2 * HOUR) })).toBe('scraped 2 h ago');
    expect(postedAgo({ date_posted: ago(1000), created_at: null })).toBe('posted just now');
  });

  it('postedInfo flags fresh postings and explains scrape-time fallbacks', () => {
    const fresh = postedInfo({ date_posted: ago(3 * HOUR), created_at: null });
    expect(fresh).toMatchObject({ label: 'Posted 3 h ago', cls: 'badge-fresh' });
    const old = postedInfo({ date_posted: null, created_at: ago(30 * HOUR) });
    expect(old?.label).toBe('Scraped 1 d ago');
    expect(old?.cls).toBe('badge-posted');
    expect(old?.title).toContain('Exact posting date unavailable');
    expect(postedInfo({ date_posted: null, created_at: null })).toBeNull();
  });

  it('dayKey and addedDayLabel group by calendar day', () => {
    expect(dayKey(NOW.toISOString())).toBe('Today');
    expect(dayKey(ago(24 * HOUR))).toBe('Yesterday');
    expect(dayKey('garbage')).toBe('Unknown date');
    expect(addedDayLabel(NOW.toISOString())).toBe('Added today');
    expect(addedDayLabel(undefined)).toBe('Added on an unknown date');
  });

  it('postedTime falls back to created_at and 0 for bad dates', () => {
    const j = { date_posted: null, created_at: ago(HOUR) };
    expect(postedTime(j)).toBe(NOW.getTime() - HOUR);
    expect(postedTime({ date_posted: null, created_at: null })).toBe(0);
  });

  it('companyTint is stable per name', () => {
    expect(companyTint('Acme')).toEqual(companyTint('Acme'));
    expect(companyTint('Acme').background).toMatch(/^hsl\(\d+ 55% 93%\)$/);
  });

  it('buildResumeFilename strips punctuation', () => {
    expect(buildResumeFilename('Acme, Inc.')).toBe('Aryaman_Swami_Resume_Acme_Inc.pdf');
  });

  it('scoreClass buckets scores', () => {
    expect([80, 75, 60, 50, 10].map(scoreClass)).toEqual(['good', 'good', 'ok', 'ok', 'bad']);
  });

  it('sourceLabel maps known sources and prettifies unknown ones', () => {
    expect(sourceLabel('n8n')).toBe('Scraped');
    expect(sourceLabel('some-board')).toBe('Some board');
    expect(sourceLabel(null)).toBe('Unknown');
  });

  it('buildReferralTemplate fills placeholders', () => {
    const msg = buildReferralTemplate({ company: 'Acme', role: 'Dev' } as Pick<
      Job,
      'company' | 'role'
    >);
    expect(msg).toContain('Hi Name,');
    expect(msg).toContain('a Dev role at Acme');
    expect(msg).toContain('Job ID: N/A');
  });

  it('exposes pipeline constants', () => {
    expect(PIPELINE_STAGES).not.toContain('not_interested');
    expect(STATUS_OPTIONS).toHaveLength(6);
  });
});
