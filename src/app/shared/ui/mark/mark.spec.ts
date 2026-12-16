import { TestBed } from '@angular/core/testing';
import { Mark } from './mark';

describe('Mark', () => {
  it('renders an aria-hidden svg and toggles the large class', () => {
    const fixture = TestBed.createComponent(Mark);
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.classList.contains('large')).toBe(false);
    fixture.componentRef.setInput('large', true);
    fixture.detectChanges();
    expect(svg.classList.contains('large')).toBe(true);
  });
});
