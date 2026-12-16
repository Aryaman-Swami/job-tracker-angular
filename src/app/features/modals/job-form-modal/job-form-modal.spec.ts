import { TestBed } from '@angular/core/testing';
import { JobSubmit } from '../../../core/models/job.model';
import { makeJob } from '../../jobs/detail-panel/job.fixture';
import { JobFormModal, optionalUrl, roleValidator } from './job-form-modal';
import { FormControl, FormGroup } from '@angular/forms';

function setup(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(JobFormModal);
  fixture.componentRef.setInput('open', true);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  const submit = vi.fn<(v: JobSubmit) => void>();
  fixture.componentInstance.submit.subscribe(submit);
  const el = fixture.nativeElement as HTMLElement;
  const type = (selector: string, value: string): void => {
    const input = el.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const send = async (): Promise<void> => {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  return { fixture, el, submit, type, send };
}

describe('validators', () => {
  it('optionalUrl accepts empty and http(s) only', () => {
    expect(optionalUrl(new FormControl(''))).toBeNull();
    expect(optionalUrl(new FormControl('https://a.com'))).toBeNull();
    expect(optionalUrl(new FormControl('ftp://a.com'))).toEqual({ url: true });
    expect(optionalUrl(new FormControl('nope'))).toEqual({ url: true });
  });

  it('roleValidator wants the select when roles exist, the text otherwise', () => {
    const group = (select: string, typed: string) =>
      new FormGroup({ roleSelect: new FormControl(select), roleNew: new FormControl(typed) });
    expect(roleValidator(() => true)(group('', ''))).toEqual({ roleRequired: true });
    expect(roleValidator(() => true)(group('SRE', ''))).toBeNull();
    expect(roleValidator(() => true)(group('__new__', ' '))).toEqual({ roleRequired: true });
    expect(roleValidator(() => true)(group('__new__', 'QA'))).toBeNull();
    expect(roleValidator(() => false)(group('', 'QA'))).toBeNull();
  });
});

describe('JobFormModal', () => {
  it('renders nothing when closed', async () => {
    const { fixture, el } = setup({ open: false });
    await fixture.whenStable();
    expect(el.querySelector('.modal')).toBeNull();
  });

  it('blocks an empty submit and shows field errors', async () => {
    const { fixture, el, submit, send } = setup();
    await fixture.whenStable();
    await send();
    expect(submit).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter the company name.');
    expect(el.textContent).toContain('Choose or enter a role.');
  });

  it('rejects an invalid URL and email', async () => {
    const { fixture, el, submit, type, send } = setup();
    await fixture.whenStable();
    type('input[formControlName="company"]', 'Acme');
    type('input[formControlName="roleNew"]', 'SRE');
    type('input[formControlName="jobUrl"]', 'not a url');
    type('input[formControlName="contactEmail"]', 'bad');
    await send();
    expect(submit).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a full URL');
    expect(el.textContent).toContain('valid email');
  });

  it('submits a trimmed payload with nulls for blank optional fields', async () => {
    const { fixture, submit, type, send } = setup();
    await fixture.whenStable();
    type('input[formControlName="company"]', '  Acme  ');
    type('input[formControlName="roleNew"]', ' Backend Engineer ');
    type('input[formControlName="jobUrl"]', 'https://acme.com/j');
    type('textarea[formControlName="notes"]', '   ');
    await send();
    expect(submit).toHaveBeenCalledWith({
      id: undefined,
      company: 'Acme',
      role: 'Backend Engineer',
      job_ref_id: null,
      contact_name: null,
      contact_email: null,
      job_url: 'https://acme.com/j',
      linkedin_profile_url: null,
      needs_referral: false,
      description: null,
      notes: null,
    });
  });

  it('prefills when editing and picks the saved role from the select', async () => {
    const mine = makeJob({ id: 1, role: 'SRE' });
    const other = makeJob({ id: 2, role: 'QA' });
    const { fixture, el, submit, send } = setup({ job: mine, allJobs: [mine, other] });
    await fixture.whenStable();
    expect(el.querySelector('#job-form-title')?.textContent).toBe('Edit job');
    expect((el.querySelector('input[formControlName="company"]') as HTMLInputElement).value).toBe(
      'Acme Corp',
    );
    expect((el.querySelector('#job-role') as HTMLSelectElement).value).toBe('SRE');
    expect([...el.querySelectorAll('#job-role option')].map((o) => o.textContent)).toEqual([
      'Choose a role',
      'QA',
      'SRE',
      'New role…',
    ]);
    await send();
    expect(submit.mock.calls[0][0]).toMatchObject({
      id: 1,
      company: 'Acme Corp',
      role: 'SRE',
      needs_referral: true,
    });
  });

  it('shows the parent error and busy state, and re-enables after an error', async () => {
    const { fixture, el, type, send } = setup();
    await fixture.whenStable();
    type('input[formControlName="company"]', 'Acme');
    type('input[formControlName="roleNew"]', 'SRE');
    await send();
    const save = el.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fixture.componentRef.setInput('error', 'The job was not saved.');
    await fixture.whenStable();
    expect(save.disabled).toBe(false);
    expect(el.querySelector('.modal-body > .error-line')?.textContent).toBe(
      'The job was not saved.',
    );
  });
});
