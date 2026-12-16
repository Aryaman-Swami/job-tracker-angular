import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';

function setup(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(ConfirmDialog);
  fixture.componentRef.setInput('open', true);
  fixture.componentRef.setInput('title', 'Delete Acme?');
  fixture.componentRef.setInput('body', 'This cannot be undone.');
  fixture.componentRef.setInput('confirmLabel', 'Delete job');
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  return {
    fixture,
    el: fixture.nativeElement as HTMLElement,
    component: fixture.componentInstance,
  };
}
const buttons = (el: HTMLElement): HTMLButtonElement[] =>
  [...el.querySelectorAll('.modal-foot button')] as HTMLButtonElement[];

describe('ConfirmDialog', () => {
  it('renders nothing when closed', async () => {
    const { fixture, el } = setup({ open: false });
    await fixture.whenStable();
    expect(el.querySelector('.modal')).toBeNull();
  });

  it('names the object and exposes alertdialog semantics', async () => {
    const { fixture, el } = setup();
    await fixture.whenStable();
    expect(el.querySelector('#confirm-title')?.textContent).toBe('Delete Acme?');
    expect(el.querySelector('[role="alertdialog"]')?.getAttribute('aria-labelledby')).toBe(
      'confirm-title',
    );
    expect(el.querySelector('.modal-body')?.textContent).toContain('This cannot be undone.');
  });

  it('emits confirm and shows a busy state until closed', async () => {
    const { fixture, el, component } = setup();
    const confirm = vi.fn();
    component.confirm.subscribe(confirm);
    await fixture.whenStable();
    buttons(el)[1].click();
    await fixture.whenStable();
    expect(confirm).toHaveBeenCalledOnce();
    expect(buttons(el)[1].disabled).toBe(true);
    expect(buttons(el)[1].textContent?.trim()).toBe('Deleting…');
  });

  it('lets the parent control busy and emits close from Cancel, the X and the backdrop', async () => {
    const { fixture, el, component } = setup({ busy: false });
    const close = vi.fn();
    component.close.subscribe(close);
    await fixture.whenStable();
    buttons(el)[1].click();
    await fixture.whenStable();
    expect(buttons(el)[1].disabled).toBe(false);

    buttons(el)[0].click();
    (el.querySelector('.icon-btn') as HTMLButtonElement).click();
    (el.querySelector('.modal') as HTMLElement).click();
    expect(close).toHaveBeenCalledTimes(3);
  });
});
