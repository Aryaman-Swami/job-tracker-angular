import { TestBed } from '@angular/core/testing';
import { Header } from './header';

describe('Header', () => {
  function setup(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(Header);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  const buttons = (el: HTMLElement) => [
    ...el.querySelectorAll<HTMLButtonElement>('header > button'),
  ];

  it('emits add and marks the button primary on demand', () => {
    const { fixture, el } = setup({ addPrimary: true });
    let added = 0;
    fixture.componentInstance.add.subscribe(() => added++);
    const add = buttons(el)[0];
    expect(add.classList.contains('primary')).toBe(true);
    add.click();
    expect(added).toBe(1);
  });

  it('opens the menu sheet and closes it again', () => {
    const { fixture, el } = setup();
    expect(el.querySelector('.sheet')).toBeNull();
    buttons(el)[1].click();
    fixture.detectChanges();
    expect(el.querySelector('.sheet[role="dialog"]')).not.toBeNull();
    expect(buttons(el)[1].getAttribute('aria-expanded')).toBe('true');
    (el.querySelector('.sheet-head button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.sheet')).toBeNull();
  });

  it('closes the sheet and forwards logout from the embedded sidebar', () => {
    const { fixture, el } = setup();
    let out = 0;
    fixture.componentInstance.logout.subscribe(() => out++);
    buttons(el)[1].click();
    fixture.detectChanges();
    const logout = [...el.querySelectorAll<HTMLButtonElement>('.sidebar-foot button')].pop()!;
    logout.click();
    fixture.detectChanges();
    expect(out).toBe(1);
    expect(el.querySelector('.sheet')).toBeNull();
  });
});
