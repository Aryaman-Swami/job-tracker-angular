import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    // Redirect to the login screen whenever the session ends (logout, 401, or expiry).
    effect(() => {
      if (!this.auth.isLoggedIn() && !this.router.url.startsWith('/login')) {
        void this.router.navigate(['/login']);
      }
    });
    // Catches the token expiring while the tab is idle, not just on the next failed request.
    const interval = setInterval(() => this.auth.checkExpiry(), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
  }
}
