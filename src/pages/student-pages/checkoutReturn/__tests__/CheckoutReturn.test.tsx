import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MENTORSHIP_ID = '88bef39c-b25c-4089-af25-49dcaaa18711';
const ENDPOINT = `/api/v1/student/mentorships/${MENTORSHIP_ID}/overview`;

const { getMock, postMock, sessionExpiredMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  sessionExpiredMock: vi.fn(),
}));

vi.mock('../../../../services/api', () => ({ default: { get: getMock, post: postMock } }));

vi.mock('../../../../store/authStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../store/authStore')>()),
  handleSessionExpired: sessionExpiredMock,
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => null,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => null,
}));

import CheckoutReturn from '../CheckoutReturn';
import { CHECKOUT_RETURN_PATH } from '../../../../services/student-roleService/checkoutReturn';
import { CHECKOUT_MENTORSHIP_ID_KEY } from '../../../../services/student-roleService/joinOutcome';
import { useAuthStore } from '../../../../store/authStore';

function LearningProbe() {
  const { mentorshipId } = useParams<{ mentorshipId: string }>();
  return <div>Learning page for {mentorshipId}</div>;
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 } },
  });
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[CHECKOUT_RETURN_PATH]}>
        <Routes>
          <Route path={CHECKOUT_RETURN_PATH} element={<CheckoutReturn />} />
          <Route path="/student/learning" element={<div>Student area</div>} />
          <Route path="/student/learning/:mentorshipId" element={<LearningProbe />} />
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

  return { ...view, invalidateSpy };
}

function pendingResponse() {
  return {
    data: { apiResponse: { mentorship: { beforeEnroll: null, afterEnroll: null } } },
  };
}

function confirmedResponse() {
  return {
    data: {
      apiResponse: {
        mentorship: {
          beforeEnroll: null,
          afterEnroll: { id: MENTORSHIP_ID, title: 'Confirmed mentorship' },
        },
      },
    },
  };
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

function storedId() {
  return window.sessionStorage.getItem(CHECKOUT_MENTORSHIP_ID_KEY);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  getMock.mockReset();
  postMock.mockReset();
  sessionExpiredMock.mockReset();
  window.sessionStorage.clear();
  useAuthStore.setState({ userEmail: 'student@example.com' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CheckoutReturn page', () => {
  it('reads the stored UUID, checks immediately, and never calls Join or checkout', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockResolvedValue(pendingResponse());

    const { invalidateSpy } = renderPage();
    await flush();

    expect(getMock).toHaveBeenCalledTimes(1);
    const [url, config] = getMock.mock.calls[0] as [string, { params: Record<string, unknown> }];
    expect(url).toBe(ENDPOINT);
    expect(config.params).toEqual({
      topMentorshipsLimit: 0,
      UpcomingPage: 0,
      UpcomingSize: 5,
    });
    expect(getMock.mock.calls.every(([requestUrl]) => String(requestUrl).includes('/overview'))).toBe(true);
    expect(postMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Returning from checkout/i)).toBeInTheDocument();
    expect(screen.queryByText(/Enrollment confirmed/i)).not.toBeInTheDocument();
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(storedId()).toBe(MENTORSHIP_ID);
  });

  it('shows a safe error and makes no request when the UUID is missing', async () => {
    getMock.mockResolvedValue(pendingResponse());

    renderPage();
    await flush();

    expect(getMock).not.toHaveBeenCalled();
    expect(screen.getByText(/No checkout reference found/i)).toBeInTheDocument();
    expect(screen.getByText(/Back to My Learning/i)).toBeInTheDocument();
    expect(screen.queryByText(/Learning page for/i)).not.toBeInTheDocument();
  });

  it('shows a safe error and makes no request when the UUID is invalid', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, 'not-a-uuid');
    getMock.mockResolvedValue(pendingResponse());

    renderPage();
    await flush();
    await advance(2_000);

    expect(getMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Invalid checkout reference/i)).toBeInTheDocument();
    expect(screen.queryByText(/Learning page for/i)).not.toBeInTheDocument();
  });

  it('polls every 2 seconds while enrollment is still pending', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockResolvedValue(pendingResponse());

    renderPage();
    await flush();
    expect(getMock).toHaveBeenCalledTimes(1);

    await advance(2_000);
    expect(getMock).toHaveBeenCalledTimes(2);

    await advance(2_000);
    expect(getMock).toHaveBeenCalledTimes(3);
    expect(screen.queryByText(/Enrollment confirmed/i)).not.toBeInTheDocument();
  });

  it('stops polling, clears storage, invalidates caches and navigates only after confirmation', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockResolvedValueOnce(pendingResponse()).mockResolvedValueOnce(confirmedResponse());

    const { invalidateSpy } = renderPage();
    await flush();

    expect(getMock).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(storedId()).toBe(MENTORSHIP_ID);

    await advance(2_000);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText(`Learning page for ${MENTORSHIP_ID}`)).toBeInTheDocument();
    expect(storedId()).toBeNull();
    expect(invalidateSpy).toHaveBeenCalled();

    await advance(10_000);
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('shows a pending state after ~2 minutes without claiming failure or enrollment', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockResolvedValue(pendingResponse());

    const { invalidateSpy } = renderPage();
    await flush();
    await advance(118_000);

    expect(getMock).toHaveBeenCalledTimes(60);
    expect(screen.getByText(/Your payment\/enrollment confirmation is still processing/i)).toBeInTheDocument();
    expect(screen.queryByText(/payment failed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Enrollment confirmed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(`Learning page for ${MENTORSHIP_ID}`)).not.toBeInTheDocument();
    expect(storedId()).toBe(MENTORSHIP_ID);
    expect(invalidateSpy).not.toHaveBeenCalled();

    await advance(10_000);
    expect(getMock).toHaveBeenCalledTimes(60);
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
  ])('keeps polling after a transient $label without showing failure', async ({ error }) => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockRejectedValueOnce(error).mockResolvedValue(pendingResponse());

    renderPage();
    await flush();

    expect(screen.getByText(/Returning from checkout/i)).toBeInTheDocument();
    expect(screen.queryByText(/payment failed/i)).not.toBeInTheDocument();

    await advance(2_000);
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it.each([401, 403])('stops on auth status %s and preserves the stored UUID', async (status) => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    getMock.mockRejectedValue({
      response: {
        status,
        data: { errorCode: status === 401 ? 'ERR_UNAUTHENTICATED' : 'ERR_FORBIDDEN' },
      },
    });

    renderPage();
    await flush();

    expect(sessionExpiredMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Please sign in again/i)).toBeInTheDocument();
    expect(storedId()).toBe(MENTORSHIP_ID);

    await advance(10_000);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('does not overlap requests when a status check is slow', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    let resolveFirst!: (value: unknown) => void;
    getMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );

    renderPage();
    await flush();
    await advance(10_000);
    expect(getMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst(confirmedResponse());
      await Promise.resolve();
    });

    expect(screen.getByText(`Learning page for ${MENTORSHIP_ID}`)).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('aborts requests and stops background polling after leaving the page', async () => {
    window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, MENTORSHIP_ID);
    let capturedSignal: AbortSignal | undefined;
    getMock.mockImplementation((_url: string, config: { signal?: AbortSignal }) => {
      capturedSignal = config.signal;
      return new Promise(() => undefined);
    });

    const { unmount, invalidateSpy } = renderPage();
    await flush();
    expect(capturedSignal).toBeDefined();

    unmount();
    expect(capturedSignal?.aborted).toBe(true);

    await advance(10_000);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(storedId()).toBe(MENTORSHIP_ID);
  });
});
