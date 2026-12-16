import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { Login } from './login';

describe('Login', () => {
  function setup(login: AuthService['login']) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    return { fixture, router: TestBed.inject(Router) };
  }

  function fill(root: HTMLElement): void {
    const inputs = root.querySelectorAll('input');
    inputs[0].value = 'me';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = 'pw';
    inputs[1].dispatchEvent(new Event('input'));
  }

  it('navigates home after a successful sign-in', () => {
    const login = vi.fn(() => of(undefined));
    const { fixture, router } = setup(login);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const root = fixture.nativeElement as HTMLElement;
    fill(root);
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(login).toHaveBeenCalledWith('me', 'pw');
    expect(nav).toHaveBeenCalledWith(['/']);
  });

  it('shows the error message when sign-in fails', () => {
    const { fixture } = setup(() => throwError(() => new Error('Bad credentials')));
    const root = fixture.nativeElement as HTMLElement;
    fill(root);
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(root.querySelector('.error-line')?.textContent).toContain('Bad credentials');
  });

  it('toggles password visibility', () => {
    const { fixture } = setup(() => of(undefined));
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>('.pw-wrap button')!;
    toggle.click();
    fixture.detectChanges();
    expect(root.querySelector<HTMLInputElement>('#login-password')!.type).toBe('text');
  });
});
