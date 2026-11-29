/**
 * BC-09 — pure join outcome decisions.
 *
 * Kept separate from React components/hooks so checkout redirects, free-tier
 * enrollment and unsafe responses can be unit-tested without a DOM.
 *
 * Verified backend contract (live OpenAPI, 2026-11-29):
 * - POST /api/v1/mentorship/{mentorshipId}/join
 * - A $0 mentorship (effective price 0 after discount) enrolls immediately.
 * - Otherwise, when Stripe is enabled, the backend returns a `checkoutUrl` and
 *   enrollment is created only after the signature-verified webhook.
 * - With STRIPE_ENABLED=false the legacy direct join applies.
 */

/** Tab-scoped hand-off value for the checkout return page (Batch 3). */
export const CHECKOUT_MENTORSHIP_ID_KEY = 'edunest:checkout:mentorship-id';

/** Official Stripe-hosted Checkout domain. No custom domains are verified. */
const CHECKOUT_HOSTS = new Set(['checkout.stripe.com']);

export type JoinOutcomeErrorReason =
  | 'paid-without-checkout-url'
  | 'unknown-pricing'
  | 'stripe-disabled-with-checkout-url'
  | 'invalid-checkout-url';

export type JoinOutcome =
  | { kind: 'redirect'; checkoutUrl: string }
  | { kind: 'direct-enroll' }
  | { kind: 'error'; reason: JoinOutcomeErrorReason };

export interface JoinOutcomeInput {
  stripeEnabled: boolean;
  /** null means the frontend could not verify the effective price. */
  isPaid: boolean | null;
  checkoutUrl: unknown;
}

/** BC-09 Batch 4 — safe classification for a failed Join request. */
export type JoinErrorOutcome =
  | { kind: 'conflict' }
  | { kind: 'other' };

export interface JoinErrorInput {
  /** HTTP status from the normalized API error. */
  status: number;
}

/**
 * Safe generic conflict message. The live OpenAPI documents no 409 response
 * schema, error code or example for POST /join, so the frontend cannot claim
 * "already enrolled" or "pending checkout" without inventing a backend code.
 */
export const JOIN_CONFLICT_MESSAGE =
  'This mentorship request conflicts with your current enrollment or checkout status. No new payment was started. Please check My Learning before trying again.';

interface PricingDetails {
  price?: unknown;
  discountPercentage?: unknown;
  finalPrice?: unknown;
}

export const JOIN_OUTCOME_MESSAGES: Record<JoinOutcomeErrorReason, string> = {
  'paid-without-checkout-url':
    'Checkout could not be started. You have not been enrolled; please try again.',
  'unknown-pricing':
    "We could not confirm this mentorship's price. You have not been enrolled; please try again.",
  'stripe-disabled-with-checkout-url':
    'Stripe checkout is not enabled for this environment. You have not been enrolled.',
  'invalid-checkout-url': 'The checkout link is invalid. You have not been enrolled.',
};

/**
 * Determines paid/free status from the same pricing fields the enroll page
 * already displays. Returns null instead of guessing when no usable price is
 * available, so a paid mentorship cannot be silently treated as free.
 */
export function getMentorshipPaidStatus(details: PricingDetails | null | undefined): boolean | null {
  if (!details) return null;

  const finalPrice = Number(details.finalPrice);
  if (
    details.finalPrice !== undefined &&
    details.finalPrice !== null &&
    details.finalPrice !== '' &&
    Number.isFinite(finalPrice) &&
    finalPrice >= 0
  ) {
    return finalPrice > 0;
  }

  const price = Number(details.price);
  const discount = Number(details.discountPercentage);
  if (
    details.price !== undefined &&
    details.price !== null &&
    details.discountPercentage !== undefined &&
    details.discountPercentage !== null &&
    Number.isFinite(price) &&
    Number.isFinite(discount) &&
    price >= 0 &&
    discount >= 0 &&
    discount <= 100
  ) {
    return price * (1 - discount / 100) > 0;
  }

  return null;
}

function hasCheckoutUrl(value: unknown): boolean {
  return value !== undefined && value !== null;
}

/**
 * Allows only absolute HTTPS URLs on the confirmed Stripe-hosted Checkout
 * domain. Credentials and non-default ports are rejected; Stripe's path, query
 * string and fragment are preserved.
 */
export function isValidCheckoutUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }

  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.port !== '' && url.port !== '443') return false;
  if (!CHECKOUT_HOSTS.has(url.hostname.toLowerCase())) return false;

  return true;
}

/**
 * BC-09 Batch 4 — classify a Join failure using ONLY the HTTP status.
 *
 * Verified live OpenAPI (2026-11-29): POST /api/v1/mentorship/{mentorshipId}/join
 * documents only a 200 response; there is no 409 schema, no errorCode catalog
 * and no example distinguishing "already enrolled" from "pending checkout".
 * `errorCode` and `message` are therefore deliberately ignored here: neither
 * can be trusted to identify a specific conflict case, and message matching
 * would be a guess. Any 409 is handled as a generic conflict; all other
 * statuses keep their existing error handling.
 */
export function decideJoinErrorOutcome(input: JoinErrorInput): JoinErrorOutcome {
  return input.status === 409 ? { kind: 'conflict' } : { kind: 'other' };
}

/**
 * Decide what the join response means. The backend is authoritative about
 * whether checkout is needed: a valid Stripe URL always wins. A paid/free
 * mismatch or an unsafe URL is reported as an error — never as enrollment.
 */
export function decideJoinOutcome(input: JoinOutcomeInput): JoinOutcome {
  const { stripeEnabled, isPaid, checkoutUrl } = input;

  if (hasCheckoutUrl(checkoutUrl)) {
    if (!stripeEnabled) {
      return { kind: 'error', reason: 'stripe-disabled-with-checkout-url' };
    }
    if (!isValidCheckoutUrl(checkoutUrl)) {
      return { kind: 'error', reason: 'invalid-checkout-url' };
    }
    return { kind: 'redirect', checkoutUrl: new URL(checkoutUrl.trim()).toString() };
  }

  // No checkoutUrl: preserve legacy/free behavior when Stripe is off.
  if (!stripeEnabled) {
    return { kind: 'direct-enroll' };
  }

  if (isPaid === false) {
    return { kind: 'direct-enroll' };
  }
  if (isPaid === true) {
    return { kind: 'error', reason: 'paid-without-checkout-url' };
  }
  return { kind: 'error', reason: 'unknown-pricing' };
}
