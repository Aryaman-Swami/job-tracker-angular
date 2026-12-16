/** Pipeline stages a job moves through. `not_interested` is hidden from lists by the API. */
export type JobStatus =
  'to_ask' | 'asked' | 'applied' | 'responded' | 'declined' | 'not_interested';

/** Which list the sidebar is showing. */
export type JobView = 'scraped' | 'manual';

/** Sort keys offered by the toolbar. */
export type SortKey =
  'added_desc' | 'added_asc' | 'posted_desc' | 'company_asc' | 'score_desc' | string;

/** ATS score sub-scores keyed by dimension (keywords, skills, experience, title_alignment). */
export type Breakdown = Record<string, number>;

/** Job row exactly as the backend returns it (snake_case JSON). */
export interface Job {
  id: number;
  job_ref_id: string | null;
  company: string;
  role: string | null;
  contact_name: string | null;
  contact_email: string | null;
  job_url: string | null;
  status: JobStatus;
  source: string | null;
  notes: string | null;
  description: string | null;
  needs_referral: boolean;
  linkedin_profile_url: string | null;
  tailored_resume_latex: string | null;
  tailored_skills_match: string[] | null;
  date_posted: string | null;
  created_at: string | null;
  updated_at: string | null;
  ats_score: number | null;
  ats_breakdown: Breakdown | null;
  ats_matched_keywords: string[] | null;
  ats_missing_keywords: string[] | null;
  ats_suggestions: string[] | null;
  ats_scored_at: string | null;
  /** Client-only: note from the last tailor run (e.g. page-fitting). */
  _tailor_note?: string | null;
}

/** Fields the add/edit form may send. */
export type JobInput = Partial<Omit<Job, 'id'>>;
/** Body of the add/edit modal submit; `id` present means edit. */
export type JobSubmit = JobInput & { id?: number };
/** Partial update merged into a job in the store. */
export type JobPatch = Partial<Job>;

/** One page of jobs covering a few distinct days. */
export interface JobPage {
  jobs: Job[];
  hasMore: boolean;
  nextBefore: string | null;
}

/** Query parameters for GET /api/jobs. */
export type JobQuery = Record<string, string>;

/** Result of an ATS score run (and the persisted-score lookup when `scored`). */
export interface AtsResult {
  score: number;
  breakdown?: Breakdown | null;
  matched_keywords?: string[] | null;
  missing_keywords?: string[] | null;
  suggestions?: string[] | null;
  scored_at?: string | null;
}

/** Response of POST /api/async/ats-score/:id once polling finishes. */
export interface AtsRunResponse extends Partial<AtsResult> {
  ok: boolean;
  error?: string;
}

/** Response of GET /api/ats-score/:id. */
export interface PersistedAtsResponse extends Partial<AtsResult> {
  ok: boolean;
  scored: boolean;
}

/** Gaps handed back to the tailor call after an ATS run. */
export interface AtsFeedback {
  missing_keywords?: string[];
  suggestions?: string[];
  extra_instructions?: string;
}

export interface KeywordCoverage {
  placed: string[];
  claimedButNotFound: string[];
  gaps: string[];
  coveragePct: number;
}

/** Response of POST /api/async/tailor/:id once polling finishes. */
export interface TailorResult {
  ok: boolean;
  latex?: string;
  pages?: number;
  note?: string | null;
  skillsMatch?: string[];
  keywordCoverage?: KeywordCoverage;
  error?: string;
}

export interface PdfCheckItem {
  name: string;
  ok: boolean;
  detail: string;
}

/** Response of POST /api/pdf-check/:id. */
export interface PdfCheckResult {
  ok?: boolean;
  passed?: boolean;
  checks?: PdfCheckItem[];
  keywords_lost_in_pdf?: string[];
  error?: string;
}

export interface SyncResult {
  ok: boolean;
  [key: string]: unknown;
}

export interface ResumeResponse {
  content?: string | null;
  [key: string]: unknown;
}

export interface SaveLatexResponse {
  ok: boolean;
  job?: Job;
}

export type SyncState = 'idle' | 'busy' | 'done' | 'failed';

/** What the PDF preview modal is showing. `jobId` null means the base resume. */
export interface PdfPreview {
  blob: Blob;
  filename: string;
  latex: string;
  jobId: number | null;
  company: string | null;
}

/** Normalised error thrown by the HTTP layer. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
