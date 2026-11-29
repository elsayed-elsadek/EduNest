import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHECKOUT_RETURN_PATH,
  MAX_POLL_ATTEMPTS,
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  clearStoredCheckoutMentorshipId,
  getStoredCheckoutMentorshipId,
  isValidMentorshipId,
} from '../checkoutReturn';
import { CHECKOUT_MENTORSHIP_ID_KEY } from '../joinOutcome';

const UUID = '88bef39c-b25c-4089-af25-49dcaaa18711';

describe('checkout return contract helpers', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('defines the return path and bounded polling constants', () => {
    expect(CHECKOUT_RETURN_PATH).toBe('/student/checkout/return');
    expect(POLL_INTERVAL_MS).toBe(2_000);
    expect(POLL_TIMEOUT_MS).toBe(120_000);
    expect(MAX_POLL_ATTEMPTS).toBe(60);
  });

  it.each([
    UUID,
    UUID.toUpperCase(),
    '00000000-0000-0000-0000-000000000000',
  ])('accepts UUID-shaped mentorship id %s', (value) => {
    expect(isValidMentorshipId(value)).toBe(true);
  });

  it.each(['', '123', 'not-a-uuid', 42, null, undefined, `${UUID}extra`])(
    'rejects invalid mentorship id %s',
    (value) => {
      expect(isValidMentorshipId(value)).toBe(false);
    }
  );

  it('reports a missing checkout reference without inventing an id', () => {
    expect(getStoredCheckoutMentorshipId()).toEqual({ status: 'missing', value: null });
  });

  it('reads and trims the valid UUID written by Batch 2', () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, `  ${UUID}  `);

    expect(getStoredCheckoutMentorshipId()).toEqual({ status: 'valid', id: UUID });
  });

  it('reports an invalid stored value without calling any API', () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, 'not-a-uuid');

    expect(getStoredCheckoutMentorshipId()).toEqual({ status: 'invalid', value: 'not-a-uuid' });
  });

  it('clears only the checkout key and leaves other tab data untouched', () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, UUID);
    window.sessionStorage.setItem('edunest:unrelated', 'keep-me');

    clearStoredCheckoutMentorshipId();

    expect(window.sessionStorage.getItem(CHECKOUT_MENTORSHIP_ID_KEY)).toBeNull();
    expect(window.sessionStorage.getItem('edunest:unrelated')).toBe('keep-me');
  });
});
