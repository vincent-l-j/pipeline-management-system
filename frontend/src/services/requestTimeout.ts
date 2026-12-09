/**
 * How long a page waits on a request before treating it as failed.
 *
 * Passed per request, not set on the shared client: uploads and exports can
 * legitimately run longer. Kept out of `api.ts` because page tests replace that
 * module with a mock, and a constant there would vanish with it.
 */
export const REQUEST_TIMEOUT_MS = 15_000;
