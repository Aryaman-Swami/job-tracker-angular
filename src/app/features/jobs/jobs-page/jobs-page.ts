import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Job, PdfPreview } from '../../../core/models/job.model';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { JobFormModal } from '../../modals/job-form-modal/job-form-modal';
import { PdfPreviewModal } from '../../modals/pdf-preview-modal/pdf-preview-modal';
import { ResumeModal } from '../../modals/resume-modal/resume-modal';
import { DetailPanel, JobUpdate, StatusChange, TailorRequest } from '../detail-panel/detail-panel';
import { Header } from '../header/header';
import { JobList } from '../job-list/job-list';
import { JobsStore, VIEW_TITLES } from '../jobs.store';
import { PipelineStrip } from '../pipeline-strip/pipeline-strip';
import { Sidebar } from '../sidebar/sidebar';
import { Toolbar } from '../toolbar/toolbar';

/** The authed shell (AuthedApp in App.jsx): wires the store to the list UI and all modals. */
@Component({
  selector: 'app-jobs-page',
  imports: [
    Sidebar,
    Header,
    PipelineStrip,
    Toolbar,
    JobList,
    DetailPanel,
    JobFormModal,
    ResumeModal,
    PdfPreviewModal,
    ConfirmDialog,
  ],
  providers: [JobsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jobs-page.html',
})
export class JobsPage {
  protected readonly store = inject(JobsStore);
  protected readonly titles = VIEW_TITLES;

  protected onTailor(req: TailorRequest): void {
    void this.store.handleTailor(req.jobId, req.atsFeedback ?? undefined);
  }

  protected onJobUpdated(u: JobUpdate): void {
    this.store.handleJobUpdated(u.jobId, u.patch);
  }

  protected onStatusChange(c: StatusChange): void {
    void this.store.handleStatusChange(c.job, c.status);
  }

  protected onOpenPdfPreview(p: PdfPreview): void {
    this.store.handleOpenPdfPreview(
      p.blob,
      p.filename,
      p.latex,
      p.jobId as number,
      p.company as string,
    );
  }

  protected onPdfGenerated(p: PdfPreview): void {
    this.store.handleResumePdfGenerated(p.blob, p.filename, p.latex);
  }

  protected onSelect(job: Job): void {
    this.store.handleSelect(job);
  }
}
