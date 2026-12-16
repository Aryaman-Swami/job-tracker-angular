import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The Job Tracker mark: a tick above two ledger rules. */
@Component({
  selector: 'app-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mark.html',
})
export class Mark {
  readonly large = input(false);
}
