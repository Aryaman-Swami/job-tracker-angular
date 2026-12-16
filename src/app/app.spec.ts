import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { AuthService } from './core/services/auth.service';

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient()],
    });
  });

  it('renders a router outlet', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).toBeTruthy();
  });

  it('sends the user to /login once the session ends', async () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject((await import('@angular/router')).Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.createComponent(App).detectChanges();
    await TestBed.inject((await import('@angular/core')).ApplicationRef).whenStable();
    auth.logout();
    TestBed.tick();
    expect(nav).toHaveBeenCalledWith(['/login']);
  });
});
