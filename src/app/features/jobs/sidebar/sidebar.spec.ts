import { TestBed } from '@angular/core/testing';
import { Sidebar, syncText } from './sidebar';

describe('Sidebar', () => {
  function setup(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(Sidebar);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('maps sync states to labels', () => {
    expect(syncText('idle')).toBe('Sync jobs');
    expect(syncText('busy')).toBe('Syncing…');
    expect(syncText('done')).toBe('Synced just now');
    expect(syncText('failed')).toBe('Sync failed. Try again');
  });

  it('shows the brand only outside the sheet and marks the current view', () => {
    const a = setup({ view: 'manual' });
    expect(a.el.querySelector('.brand')).not.toBeNull();
    const current = a.el.querySelector('[aria-current="page"]');
    expect(current?.textContent).toContain('Added by me');
    expect(setup({ sheet: true }).el.querySelector('.brand')).toBeNull();
  });

  it('shows the to-ask badge on the scraped link only when positive', () => {
    expect(setup({ toAsk: 4 }).el.querySelector('.nav-count')?.textContent).toBe('To ask 4');
    expect(setup({ toAsk: 0 }).el.querySelector('.nav-count')).toBeNull();
  });

  it('emits navigation, filter, sync and logout events', () => {
    const { fixture, el } = setup();
    const c = fixture.componentInstance;
    const log: string[] = [];
    c.navigate.subscribe((v) => log.push(`nav:${v}`));
    c.resume.subscribe(() => log.push('resume'));
    c.toggleNeedsReferral.subscribe(() => log.push('toggle'));
    c.sync.subscribe(() => log.push('sync'));
    c.logout.subscribe(() => log.push('logout'));
    const links = el.querySelectorAll<HTMLAnchorElement>('a.nav-item');
    links[1].addEventListener('click', (e) => e.preventDefault());
    links[2].addEventListener('click', (e) => e.preventDefault());
    links[1].click();
    links[2].click();
    (el.querySelector('.switch') as HTMLInputElement).click();
    const buttons = el.querySelectorAll<HTMLButtonElement>('.sidebar-foot button');
    buttons[0].click();
    buttons[1].click();
    expect(log).toEqual(['nav:manual', 'resume', 'toggle', 'sync', 'logout']);
  });

  it('disables sync while busy and shows the last synced stamp otherwise', () => {
    const busy = setup({ syncState: 'busy', lastSynced: new Date() });
    expect(busy.el.querySelector<HTMLButtonElement>('.sidebar-foot button')?.disabled).toBe(true);
    expect(busy.el.querySelector('.spinner')).not.toBeNull();
    expect(busy.el.querySelector('.sync-stamp')).toBeNull();
    const failed = setup({ syncState: 'failed', lastSynced: new Date() });
    expect(failed.el.querySelector('.sync-stamp.failed')).not.toBeNull();
  });
});
