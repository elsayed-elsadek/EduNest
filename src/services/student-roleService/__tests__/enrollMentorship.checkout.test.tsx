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
}));

import { useJoinMentorship } from '../enrollMentorship';
import { JOIN_OUTCOME_MESSAGES } from '../joinOutcome';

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
    expect(invalidateSpy).toHaveBeenCalledTimes(3);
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
