import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const VALID_CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123#session_suffix';
const MENTORSHIP_ID = '88bef39c-b25c-4089-af25-49dcaaa18711';

const { postMock, toastMock, envState } = vi.hoisted(() => ({
  postMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn() },
  envState: { stripeEnabled: true },
}));

vi.mock('../../api', () => ({ default: { post: postMock } }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));
vi.mock('../../../config/env', () => ({
  get appConfig() {
    return envState;
  },
  getAssetUrl: (value: string) => value,
  IS_DEVELOPMENT: false,
}));

import { useJoinMentorship } from '../enrollMentorship';
import { JOIN_CONFLICT_MESSAGE, JOIN_OUTCOME_MESSAGES } from '../joinOutcome';
import { LEARNING_KEYS } from '../../../hooks/student-roleHooks/Usemylearning';

function makeWrapper() {
  // The app's global mutation retry is 1; the mutation itself must override it.
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: 1 } } });
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidateSpy };
}

beforeEach(() => {
  vi.clearAllMocks();
  envState.stripeEnabled = true;
});

describe('useJoinMentorship checkout decisions', () => {
  it('redirects a paid mentorship without claiming enrollment', async () => {
    postMock.mockResolvedValue({
      data: { apiResponse: { message: 'Checkout session created', checkoutUrl: VALID_CHECKOUT_URL } },
    });
    const onSuccess = vi.fn();
    const { wrapper, invalidateSpy } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: true, onSuccess }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID);
    });

    expect(onSuccess).toHaveBeenCalledWith(
      { kind: 'redirect', checkoutUrl: new URL(VALID_CHECKOUT_URL).toString() },
      { message: 'Checkout session created', checkoutUrl: VALID_CHECKOUT_URL }
    );
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('reports a paid mentorship with no checkoutUrl as an error', async () => {
    postMock.mockResolvedValue({ data: { apiResponse: { message: 'joined' } } });
    const onSuccess = vi.fn();
    const { wrapper, invalidateSpy } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: true, onSuccess }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID);
    });

    expect(onSuccess).toHaveBeenCalledWith(
      { kind: 'error', reason: 'paid-without-checkout-url' },
      { message: 'joined' }
    );
    expect(toastMock.error).toHaveBeenCalledWith(
      JOIN_OUTCOME_MESSAGES['paid-without-checkout-url']
    );
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('keeps the direct free-enrollment feedback and cache invalidation', async () => {
    postMock.mockResolvedValue({ data: { apiResponse: { message: 'joined' } } });
    const onSuccess = vi.fn();
    const { wrapper, invalidateSpy } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: false, onSuccess }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID);
    });

    expect(onSuccess).toHaveBeenCalledWith({ kind: 'direct-enroll' }, { message: 'joined' });
    expect(toastMock.success).toHaveBeenCalledWith('joined');
    expect(invalidateSpy).toHaveBeenCalledTimes(4);
    // Both MyLearning queries must refresh: stats and the paginated list.
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: LEARNING_KEYS.statsRoot });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: LEARNING_KEYS.mentorshipsRoot });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['student-profile'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['mentorships'] });
  });

  it('does not redirect when Stripe is disabled but checkoutUrl is returned', async () => {
    envState.stripeEnabled = false;
    postMock.mockResolvedValue({
      data: { apiResponse: { message: 'Checkout session created', checkoutUrl: VALID_CHECKOUT_URL } },
    });
    const onSuccess = vi.fn();
    const { wrapper, invalidateSpy } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: true, onSuccess }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID);
    });

    expect(onSuccess).toHaveBeenCalledWith(
      { kind: 'error', reason: 'stripe-disabled-with-checkout-url' },
      { message: 'Checkout session created', checkoutUrl: VALID_CHECKOUT_URL }
    );
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('does not automatically retry a failed join request', async () => {
    postMock.mockRejectedValue({
      response: {
        status: 500,
        data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: 'Backend unavailable' },
      },
    });
    const onSuccess = vi.fn();
    const { wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: true, onSuccess }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID).catch(() => undefined);
    });

    expect(postMock).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(toastMock.error).toHaveBeenCalledWith('Backend unavailable');
  });
});

describe('useJoinMentorship HTTP 409 handling (Batch 4)', () => {
  const conflictCases = [
    {
      label: 'already-enrolled wording',
      data: {
        errorCode: 'ERR_CONFLICT',
        message: 'You are already enrolled in this mentorship.',
      },
    },
    {
      label: 'pending-checkout wording',
      data: {
        errorCode: 'ERR_BUSINESS_RULE',
        message: 'A checkout session is already pending for this mentorship.',
      },
    },
    {
      label: 'missing errorCode',
      data: { message: 'Conflict' },
    },
  ];

  it.each(conflictCases)(
    'shows only the generic conflict message for $label',
    async ({ data }) => {
      postMock.mockRejectedValue({ response: { status: 409, data } });
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const onConflict = vi.fn();
      const { wrapper, invalidateSpy } = makeWrapper();

      const { result } = renderHook(
        () => useJoinMentorship({ isPaid: true, onSuccess, onError, onConflict }),
        { wrapper }
      );

      await act(async () => {
        await result.current.mutateAsync(MENTORSHIP_ID).catch(() => undefined);
      });

      expect(postMock).toHaveBeenCalledTimes(1);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onConflict).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(data.message);
      expect(toastMock.error).toHaveBeenCalledWith(data.message);
      expect(toastMock.error).not.toHaveBeenCalledWith(JOIN_CONFLICT_MESSAGE);
      expect(invalidateSpy).not.toHaveBeenCalled();
    }
  );

  it('does not treat a non-409 error with similar wording as a conflict', async () => {
    postMock.mockRejectedValue({
      response: {
        status: 500,
        data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: 'Already enrolled, try later.' },
      },
    });
    const onConflict = vi.fn();
    const onError = vi.fn();
    const { wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useJoinMentorship({ isPaid: true, onConflict, onError }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync(MENTORSHIP_ID).catch(() => undefined);
    });

    expect(onConflict).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith('Already enrolled, try later.');
    expect(postMock).toHaveBeenCalledTimes(1);
  });
});
