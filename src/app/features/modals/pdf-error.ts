import { ApiError } from '../../core/models/job.model';

/**
 * Extracts the backend's `{ error }` message from a failed PDF request (the body arrives as a
 * Blob because the request uses `responseType: 'blob'`). Returns '' when the server was not
 * reached, `fallback` when it answered without a readable message.
 */
export async function pdfErrorMessage(err: unknown, fallback: string): Promise<string> {
  if (!(err instanceof ApiError) || err.status === 0) return '';
  try {
    const body =
      err.body instanceof Blob ? (JSON.parse(await err.body.text()) as unknown) : err.body;
    if (body && typeof body === 'object' && 'error' in body) {
      const msg = (body as { error?: unknown }).error;
      if (typeof msg === 'string' && msg) return msg;
    }
  } catch {
    /* unreadable body: use the fallback */
  }
  return fallback;
}
