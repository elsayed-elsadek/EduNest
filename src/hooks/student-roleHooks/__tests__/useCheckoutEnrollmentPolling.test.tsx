import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MENTORSHIP_ID = '88bef39c-b25c-4089-af25-49dcaaa18711';
const pending = { isEnrolled: false, afterEnroll: null };
const confirmed = { isEnrolled: true, afterEnroll: { id: MENTORSHIP_ID } };

const { statusMock, sessionExpiredMock } = vi.hoisted(() => ({
  statusMock: vi.fn(),
  sessionExpiredMock: vi.fn(),
}));

vi.mock('../../../services/student-roleService/mentorshipOverview.api', () => ({
  fetchMentorshipEnrollmentStatus: statusMock,
  mentorshipOverviewKeys: {
    detail: (id: string) => ['mentorshipOverview', id],
    enrollmentStatus: (id: string) => ['mentorshipOverview', 'checkout-status', id],
  },
}));

vi.mock('../../../store/authStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../store/authStore')>()),
  handleSessionExpired: sessionExpiredMock,
}));

import { useCheckoutEnrollmentPolling } from '../useCheckoutEnrollmentPolling';

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return wrapper;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  statusMock.mockReset();
  sessionExpiredMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useCheckoutEnrollmentPolling', () => {
  it('checks immediately using the UUID and an abortable signal', async () => {
    statusMock.mockResolvedValue(pending);
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });

    await flush();

    expect(statusMock).toHaveBeenCalledTimes(1);
    expect(statusMock).toHaveBeenCalledWith(MENTORSHIP_ID, expect.any(AbortSignal));
    expect(result.current.phase).toBe('checking');
    expect(result.current.attempt).toBe(1);
  });

  it('does not request anything without a valid UUID', async () => {
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(null), {
      wrapper: makeWrapper(),
    });

    await flush();
    await advance(10_000);

    expect(statusMock).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('invalid');
  });

  it('polls once every 2 seconds while pending', async () => {
    statusMock.mockResolvedValue(pending);
    renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), { wrapper: makeWrapper() });
    await flush();

    await advance(2_000);
    expect(statusMock).toHaveBeenCalledTimes(2);

    await advance(2_000);
    expect(statusMock).toHaveBeenCalledTimes(3);
  });

  it('stops immediately once afterEnroll is non-null', async () => {
    statusMock.mockResolvedValueOnce(pending).mockResolvedValueOnce(confirmed);
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    await advance(2_000);
    expect(result.current.phase).toBe('confirmed');

    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(2);
  });

  it('never overlaps requests when a check is slow', async () => {
    let resolveFirst!: (value: unknown) => void;
    statusMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst(confirmed);
      await Promise.resolve();
    });
    expect(result.current.phase).toBe('confirmed');
  });

  it('stops after about two minutes and does not poll forever', async () => {
    statusMock.mockResolvedValue(pending);
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    // 60 attempts: t=0 plus 59 two-second intervals.
    await advance(118_000);
    expect(statusMock).toHaveBeenCalledTimes(60);
    expect(result.current.phase).toBe('pending');

    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(60);
  });

  it.each([
    {
      label: 'network error',
      error: { code: 'ERR_NETWORK', message: 'Network Error' },
    },
    {
      label: '5xx response',
      error: {
        response: {
          status: 503,
          data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: 'Temporarily unavailable' },
        },
      },
    },
  ])('treats a $label as transient', async ({ error }) => {
    statusMock.mockRejectedValueOnce(error).mockResolvedValue(pending);
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    expect(result.current.phase).toBe('checking');

    await advance(2_000);
    expect(statusMock).toHaveBeenCalledTimes(2);
  });

  it.each([401, 403])('stops on auth status %s and uses existing auth handling', async (status) => {
    statusMock.mockRejectedValue({
      response: {
        status,
        data: { errorCode: status === 401 ? 'ERR_UNAUTHENTICATED' : 'ERR_FORBIDDEN' },
      },
    });
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    expect(sessionExpiredMock).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('auth-error');

    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(1);
  });

  it('stops on a permanent non-auth error', async () => {
    statusMock.mockRejectedValue({
      response: { status: 400, data: { errorCode: 'ERR_VALIDATION', message: 'Bad request' } },
    });
    const { result } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();

    expect(result.current.phase).toBe('error');
    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(1);
  });

  it('aborts an outstanding request and stops timers on unmount', async () => {
    let capturedSignal: AbortSignal | undefined;
    let resolveFirst!: (value: unknown) => void;
    statusMock.mockImplementation((_id: string, signal: AbortSignal) => {
      capturedSignal = signal;
      return new Promise((resolve) => {
        resolveFirst = resolve;
      });
    });

    const { unmount } = renderHook(() => useCheckoutEnrollmentPolling(MENTORSHIP_ID), {
      wrapper: makeWrapper(),
    });
    await flush();
    expect(capturedSignal).toBeDefined();

    unmount();
    expect(capturedSignal?.aborted).toBe(true);

    await act(async () => {
      resolveFirst(pending);
      await Promise.resolve();
    });
    await advance(10_000);
    expect(statusMock).toHaveBeenCalledTimes(1);
  });
});
