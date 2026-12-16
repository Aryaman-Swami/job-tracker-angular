import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Card } from './card';

@Component({
  imports: [Card],
  template: `<app-card title="Details" [collapsible]="true" [defaultOpen]="false"
    ><p class="body">hi</p>
    <span cardBadge class="b">1</span></app-card
  >`,
})
class Host {}

describe('Card', () => {
  it('starts collapsed and toggles its body', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.body')).toBeNull();
    expect(el.querySelector('.panel')?.classList.contains('collapsed')).toBe(true);
    const btn = el.querySelector('.card-toggle') as HTMLButtonElement;
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    btn.click();
    fixture.detectChanges();
    expect(el.querySelector('.body')).not.toBeNull();
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.b')).not.toBeNull();
  });

  it('renders a plain heading when not collapsible', () => {
    const fixture = TestBed.createComponent(Card);
    fixture.componentRef.setInput('title', 'Plain');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h3')?.textContent).toBe('Plain');
  });
});
