import { describe, expect, it } from 'vitest';
import {
  decideJoinOutcome,
  getMentorshipPaidStatus,
  isValidCheckoutUrl,
} from '../joinOutcome';

const VALID_CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123#session_suffix';

describe('getMentorshipPaidStatus', () => {
  it('uses finalPrice when available', () => {
    expect(getMentorshipPaidStatus({ finalPrice: 80, price: 100, discountPercentage: 20 })).toBe(true);
    expect(getMentorshipPaidStatus({ finalPrice: 0, price: 100, discountPercentage: 100 })).toBe(false);
  });

  it('derives the effective price from price and discountPercentage', () => {
    expect(getMentorshipPaidStatus({ price: 100, discountPercentage: 20 })).toBe(true);
    expect(getMentorshipPaidStatus({ price: 100, discountPercentage: 100 })).toBe(false);
  });

  it('returns null instead of guessing when pricing is unusable', () => {
    expect(getMentorshipPaidStatus(null)).toBeNull();
    expect(getMentorshipPaidStatus({ price: 'bad', discountPercentage: 0 })).toBeNull();
    expect(getMentorshipPaidStatus({ price: 100, discountPercentage: 120 })).toBeNull();
  });
});

describe('isValidCheckoutUrl', () => {
  it('accepts an HTTPS URL on the confirmed Stripe Checkout host', () => {
    expect(isValidCheckoutUrl(VALID_CHECKOUT_URL)).toBe(true);
  });

  it.each([
    ['malformed', 'not-a-url'],
    ['empty', '   '],
    ['non-string', { url: VALID_CHECKOUT_URL }],
    ['http', 'http://checkout.stripe.com/c/pay/cs_test_123'],
    ['credentials', 'https://user:pass@checkout.stripe.com/c/pay/cs_test_123'],
    ['non-allowlisted host', 'https://evil.example/c/pay/cs_test_123'],
    ['host suffix trick', 'https://checkout.stripe.com.evil.example/c/pay/cs_test_123'],
    ['non-default port', 'https://checkout.stripe.com:8443/c/pay/cs_test_123'],
  ])('rejects %s', (_label, value) => {
    expect(isValidCheckoutUrl(value)).toBe(false);
  });
});

describe('decideJoinOutcome', () => {
  it('redirects when Stripe is enabled, the mentorship is paid and the URL is valid', () => {
    expect(
      decideJoinOutcome({
        stripeEnabled: true,
        isPaid: true,
        checkoutUrl: VALID_CHECKOUT_URL,
      })
    ).toEqual({ kind: 'redirect', checkoutUrl: new URL(VALID_CHECKOUT_URL).toString() });
  });

  it('accepts a valid Stripe URL even if cached pricing says free', () => {
    expect(
      decideJoinOutcome({
        stripeEnabled: true,
        isPaid: false,
        checkoutUrl: VALID_CHECKOUT_URL,
      })
    ).toEqual({ kind: 'redirect', checkoutUrl: new URL(VALID_CHECKOUT_URL).toString() });
  });

  it('reports an error when a paid mentorship has no checkoutUrl', () => {
    expect(
      decideJoinOutcome({ stripeEnabled: true, isPaid: true, checkoutUrl: undefined })
    ).toEqual({ kind: 'error', reason: 'paid-without-checkout-url' });
  });

  it('does not claim enrollment when pricing cannot be verified', () => {
    expect(
      decideJoinOutcome({ stripeEnabled: true, isPaid: null, checkoutUrl: null })
    ).toEqual({ kind: 'error', reason: 'unknown-pricing' });
  });

  it('preserves direct enrollment for a free mentorship with Stripe enabled', () => {
    expect(
      decideJoinOutcome({ stripeEnabled: true, isPaid: false, checkoutUrl: undefined })
    ).toEqual({ kind: 'direct-enroll' });
  });

  it('preserves legacy direct enrollment with Stripe disabled', () => {
    expect(
      decideJoinOutcome({ stripeEnabled: false, isPaid: false, checkoutUrl: undefined })
    ).toEqual({ kind: 'direct-enroll' });
  });

  it('does not redirect when Stripe is disabled but checkoutUrl is returned', () => {
    expect(
      decideJoinOutcome({
        stripeEnabled: false,
        isPaid: true,
        checkoutUrl: VALID_CHECKOUT_URL,
      })
    ).toEqual({ kind: 'error', reason: 'stripe-disabled-with-checkout-url' });
  });

  it.each([
    ['malformed', 'not-a-url'],
    ['http', 'http://checkout.stripe.com/c/pay/cs_test_123'],
    ['credentials', 'https://user:pass@checkout.stripe.com/c/pay/cs_test_123'],
    ['non-allowlisted hostname', 'https://evil.example/c/pay/cs_test_123'],
  ])('rejects a %s checkoutUrl', (_label, checkoutUrl) => {
    expect(
      decideJoinOutcome({ stripeEnabled: true, isPaid: true, checkoutUrl })
    ).toEqual({ kind: 'error', reason: 'invalid-checkout-url' });
  });
});
