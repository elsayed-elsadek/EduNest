/**
 * BC-09 — Batch 3: checkout return constants and safe storage helpers.
 *
 * The backend owns the Stripe `success_url` configuration. This module defines
 * the frontend path it must point to and the tab-scoped hand-off value written
 * by Batch 2 before the browser leaves for Stripe.
 */

import { CHECKOUT_MENTORSHIP_ID_KEY } from './joinOutcome';

/** Absolute path the backend must use as Stripe Checkout `success_url`. */
export const CHECKOUT_RETURN_PATH = '/student/checkout/return';

/** Controlled polling contract: one immediate check, then every 2s, up to ~2 min. */
export const POLL_INTERVAL_MS = 2_000;
export const POLL_TIMEOUT_MS = 120_000;
export const MAX_POLL_ATTEMPTS = 60;

export type CheckoutEnrollmentPhase =
  | 'checking'
  | 'confirmed'
  | 'pending'
  | 'auth-error'
  | 'invalid'
  | 'error';

/**
 * Mentorship ids are opaque UUID strings. A broad RFC-4122-shaped check is
 * enough to prevent requests with garbage ids while accepting any UUID version
 * the backend may issue (including v7/nil). Never coerce this value to a number.
 */
export function isValidMentorshipId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value.trim()
  );
}

export type StoredCheckoutMentorshipId =
  | { status: 'valid'; id: string }
  | { status: 'missing'; value: null }
  | { status: 'invalid'; value: string };

/**
 * Reads only the UUID written by Batch 2. No token, session id or payment
 * secret is ever stored under this key.
 */
export function getStoredCheckoutMentorshipId(): StoredCheckoutMentorshipId {
  if (typeof window === 'undefined') return { status: 'missing', value: null };

  const raw = window.sessionStorage.getItem(CHECKOUT_MENTORSHIP_ID_KEY);
  if (raw === null) return { status: 'missing', value: null };

  const trimmed = raw.trim();
  if (!isValidMentorshipId(trimmed)) return { status: 'invalid', value: raw };

  return { status: 'valid', id: trimmed };
}

/** Clear the hand-off value only after a confirmed enrollment. */
export function clearStoredCheckoutMentorshipId(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(CHECKOUT_MENTORSHIP_ID_KEY);
}
