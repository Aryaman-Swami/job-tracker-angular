import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { JobView, SyncState } from '../../../core/models/job.model';
import { Dialog } from '../../../shared/directives/dialog';
import { Mark } from '../../../shared/ui/mark/mark';
import { Sidebar } from '../sidebar/sidebar';

/**
 * Under 1100px the sidebar folds into this 48px bar: the mark and product name, the one
 * action (Add job) and a menu button that opens the navigation as a full-screen sheet.
 */
@Component({
  selector: 'app-header',
  imports: [Mark, Sidebar, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.html',
})
export class Header {
  readonly addPrimary = input(false);
  // Forwarded to the sheet's Sidebar (React's sidebarProps).
  readonly view = input<JobView>('scraped');
  readonly toAsk = input(0);
  readonly needsReferral = input(false);
  readonly syncState = input<SyncState>('idle');
  readonly lastSynced = input<Date | null>(null);

  readonly add = output<void>();
  readonly navigate = output<JobView>();
  readonly resume = output<void>();
  readonly toggleNeedsReferral = output<void>();
  readonly sync = output<void>();
  readonly logout = output<void>();

  protected readonly menuOpen = signal(false);

  protected close(): void {
    this.menuOpen.set(false);
  }

  protected onNavigate(v: JobView): void {
    this.navigate.emit(v);
    this.close();
  }

  protected onResume(): void {
    this.close();
    this.resume.emit();
  }

  protected onLogout(): void {
    this.close();
    this.logout.emit();
  }
}
