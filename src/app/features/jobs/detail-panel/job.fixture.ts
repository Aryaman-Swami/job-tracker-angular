import { Job } from '../../../core/models/job.model';

/** Test fixture: a fully-populated job row. */
export function makeJob(over: Partial<Job> = {}): Job {
  return {
    id: 7,
    job_ref_id: 'REQ-1',
    company: 'Acme Corp',
    role: 'Backend Engineer',
    contact_name: 'Jane Doe',
    contact_email: 'jane@acme.com',
    job_url: 'https://acme.com/jobs/1',
    status: 'to_ask',
    source: 'manual',
    notes: null,
    description: 'Build things',
    needs_referral: true,
    linkedin_profile_url: null,
    tailored_resume_latex: null,
    tailored_skills_match: null,
    date_posted: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: null,
    ats_score: null,
    ats_breakdown: null,
    ats_matched_keywords: null,
    ats_missing_keywords: null,
    ats_suggestions: null,
    ats_scored_at: null,
    ...over,
  };
}
