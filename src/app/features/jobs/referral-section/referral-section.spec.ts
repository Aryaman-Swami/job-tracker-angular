import { TestBed } from '@angular/core/testing';
import { makeJob } from '../detail-panel/job.fixture';
import { LinkedinHelperSection, ReferralMessageSection } from './referral-section';

describe('ReferralMessageSection', () => {
  it('shows the Needed badge and Mark as asked only for to_ask jobs', async () => {
    const fixture = TestBed.createComponent(ReferralMessageSection);
    fixture.componentRef.setInput('job', makeJob({ status: 'to_ask', needs_referral: true }));
    const asked = vi.fn();
    fixture.componentInstance.markAsked.subscribe(asked);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pill.warn')?.textContent).toBe('Needed');
    expect(el.querySelector('pre')?.textContent).toContain('Acme Corp');
    const btn = [...el.querySelectorAll('button')].find(
      (b) => b.textContent === 'Mark as asked',
    ) as HTMLButtonElement;
    btn.click();
    expect(asked).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('job', makeJob({ status: 'applied', needs_referral: false }));
    await fixture.whenStable();
    expect([...el.querySelectorAll('button')].some((b) => b.textContent === 'Mark as asked')).toBe(
      false,
    );
  });
});

describe('LinkedinHelperSection', () => {
  it('builds a people-search link and a note greeting the contact by first name', async () => {
    const fixture = TestBed.createComponent(LinkedinHelperSection);
    fixture.componentRef.setInput('job', makeJob());
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    // Collapsed by default: open it.
    (el.querySelector('.card-toggle') as HTMLButtonElement).click();
    await fixture.whenStable();
    const link = el.querySelector('a.btn') as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Find people');
    expect(link.href).toContain('keywords=Jane%20Doe%20Acme%20Corp');
    expect(el.querySelector('pre')?.textContent).toMatch(
      /^Hi Jane, I'm applying for a Backend Engineer role at Acme Corp/,
    );
  });

  it('uses the stored profile URL when present', async () => {
    const fixture = TestBed.createComponent(LinkedinHelperSection);
    fixture.componentRef.setInput(
      'job',
      makeJob({ linkedin_profile_url: 'https://linkedin.com/in/jane', contact_name: null }),
    );
    await fixture.whenStable();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.btn') as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Open profile');
    expect(link.href).toBe('https://linkedin.com/in/jane');
  });
});
