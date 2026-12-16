import { TestBed } from '@angular/core/testing';
import { Toolbar } from './toolbar';

describe('Toolbar', () => {
  function setup(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(Toolbar);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the count line for each state', () => {
    const a = setup({ count: 4 });
    expect(a.el.querySelector('.count-line')?.textContent?.trim()).toBe('4 shown');
    const b = setup({ count: 2, search: ' acme ' });
    expect(b.el.querySelector('.count-line')?.textContent?.trim()).toBe('2 match "acme"');
    const c = setup({ loading: true });
    expect(c.el.querySelector('.count-line')?.textContent?.trim()).toBe('Loading jobs…');
  });

  it('emits search and sort changes', () => {
    const { fixture, el } = setup();
    const search: string[] = [];
    const sort: string[] = [];
    fixture.componentInstance.searchChange.subscribe((v) => search.push(v));
    fixture.componentInstance.sortChange.subscribe((v) => sort.push(v));
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = 'goog';
    input.dispatchEvent(new Event('input'));
    const select = el.querySelector('select') as HTMLSelectElement;
    select.value = 'posted_asc';
    select.dispatchEvent(new Event('change'));
    expect(search).toEqual(['goog']);
    expect(sort).toEqual(['posted_asc']);
  });

  it('clear button empties the search', () => {
    const { fixture, el } = setup({ search: 'x' });
    const search: string[] = [];
    fixture.componentInstance.searchChange.subscribe((v) => search.push(v));
    (el.querySelector('.clear') as HTMLButtonElement).click();
    expect(search).toEqual(['']);
  });
});
