import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CHECKOUT_MENTORSHIP_ID_KEY,
  JOIN_CONFLICT_MESSAGE,
  JOIN_OUTCOME_MESSAGES,
  type JoinOutcome,
} from '../../../../services/student-roleService/joinOutcome';
import type {
  JoinMentorshipResult,
  UseJoinMentorshipOptions,
} from '../../../../services/student-roleService/enrollMentorship';

const VALID_CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123#session_suffix';
const MENTORSHIP_ID = '88bef39c-b25c-4089-af25-49dcaaa18711';

const {
  detailsMock,
  mutateMock,
  joinState,
  joinHookState,
  assignMock,
  redirectCalls,
  enrollmentStatusMock,
} = vi.hoisted(() => ({
  detailsMock: vi.fn(),
  mutateMock: vi.fn(),
  joinState: {
    isPending: false,
    isSuccess: false,
    isError: false,
    error: null as unknown,
  },
  joinHookState: {
    options: null as
      | {
          isPaid?: boolean | null;
          onSuccess?: (outcome: JoinOutcome, result: JoinMentorshipResult) => void;
          onError?: (message: string) => void;
          onConflict?: () => void;
        }
      | null,
  },
  assignMock: vi.fn(),
  redirectCalls: [] as Array<{
    url: string;
    storedMentorshipId: string | null;
    storageLength: number;
  }>,
  enrollmentStatusMock: vi.fn(),
}));

vi.mock('../../../../services/student-roleService/mentorshipDetails.api', () => ({
  useMentorshipDetails: (...args: unknown[]) => detailsMock(...args),
}));

vi.mock('../../../../services/student-roleService/mentorshipOverview.api', () => ({
  fetchMentorshipEnrollmentStatus: (...args: unknown[]) => enrollmentStatusMock(...args),
  mentorshipOverviewKeys: {
    enrollmentStatus: (mentorshipId: string) => ['mentorshipOverview', 'checkout-status', mentorshipId],
  },
}));

vi.mock('../../../../services/student-roleService/enrollMentorship', () => ({
  useJoinMentorship: (options: UseJoinMentorshipOptions) => {
    joinHookState.options = options;
    return { mutate: mutateMock, ...joinState };
  },
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => null,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => null,
}));

vi.mock('../../../../components/common/LoadingSpinner', () => ({
  default: ({ message }: { message?: string }) => <div>{message ?? 'Loading...'}</div>,
}));

import EnrollMentorship from '../EnrollMentorship';

function mockDetails(finalPrice: number) {
  detailsMock.mockReturnValue({
    data: {
      id: MENTORSHIP_ID,
      title: 'Stripe mentorship',
      subtitle: 'Test details',
      category: 'Testing',
      difficultyLevel: 'ALL_LEVEL',
      duration: 3,
      price: 100,
      discountPercentage: finalPrice === 0 ? 100 : 20,
      finalPrice,
      priceAfterDiscount: finalPrice,
      coverImageUrl: null,
      mentorName: 'Test Mentor',
    },
    isLoading: false,
    isError: false,
    error: null,
  });
}

function renderEnrollPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/mentorships/${MENTORSHIP_ID}/enroll`]}>
        <Routes>
          <Route path="/mentorships/:mentorshipId/enroll" element={<EnrollMentorship />} />
          <Route path="/student/learning/:mentorshipId" element={<div>Learning page</div>} />
          <Route path="/student/learning" element={<div>My learning</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function submitJoin() {
  fireEvent.click(screen.getByRole('button', { name: /confirm enrollment/i }));
}

function resolveJoin(outcome: JoinOutcome, result: JoinMentorshipResult = { message: 'joined' }) {
  act(() => {
    joinHookState.options?.onSuccess?.(outcome, result);
  });
}

function rejectJoin(status: number, data: { message?: string; [key: string]: unknown }) {
  act(() => {
    joinState.isError = true;
    joinState.error = { response: { status, data } };
    joinHookState.options?.onError?.(data.message ?? '');
    if (status === 409) joinHookState.options?.onConflict?.();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  window.sessionStorage.clear();
  Object.defineProperty(window, 'scrollTo', { value: vi.fn(), writable: true });

  joinState.isPending = false;
  joinState.isSuccess = false;
  joinState.isError = false;
  joinState.error = null;
  joinHookState.options = null;
  redirectCalls.length = 0;
  enrollmentStatusMock.mockResolvedValue({ isEnrolled: false, afterEnroll: null });

  assignMock.mockImplementation((url: string) => {
    redirectCalls.push({
      url,
      storedMentorshipId: window.sessionStorage.getItem(CHECKOUT_MENTORSHIP_ID_KEY),
      storageLength: window.sessionStorage.length,
    });
  });
  vi.stubGlobal('location', { assign: assignMock });
  mockDetails(80);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('EnrollMentorship checkout behavior', () => {
  it('persists the UUID before redirecting a paid mentorship and does not claim enrollment', async () => {
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();

    expect(joinHookState.options?.isPaid).toBe(true);
    submitJoin();
    expect(mutateMock).toHaveBeenCalledWith(MENTORSHIP_ID);

    resolveJoin(
      { kind: 'redirect', checkoutUrl: VALID_CHECKOUT_URL },
      { message: 'Checkout session created', checkoutUrl: VALID_CHECKOUT_URL }
    );

    expect(assignMock).toHaveBeenCalledTimes(1);
    expect(redirectCalls).toEqual([
      {
        url: VALID_CHECKOUT_URL,
        storedMentorshipId: MENTORSHIP_ID,
        storageLength: 1,
      },
    ]);
    expect(window.sessionStorage.getItem(CHECKOUT_MENTORSHIP_ID_KEY)).toBe(MENTORSHIP_ID);
    expect(screen.getByText('Redirecting to secure checkout...')).toBeInTheDocument();
    expect(screen.queryByText('Enrollment Successful!')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^enrolled$/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Learning page')).not.toBeInTheDocument();
  });

  it('shows an error and does not redirect when a paid mentorship has no checkoutUrl', async () => {
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    submitJoin();

    resolveJoin({ kind: 'error', reason: 'paid-without-checkout-url' });

    expect(assignMock).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
    expect(screen.getByText(JOIN_OUTCOME_MESSAGES['paid-without-checkout-url'])).toBeInTheDocument();
    expect(screen.queryByText('Enrollment Successful!')).not.toBeInTheDocument();
  });

  it('keeps the previous success behavior for a free mentorship', async () => {
    mockDetails(0);
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();

    expect(joinHookState.options?.isPaid).toBe(false);
    submitJoin();
    resolveJoin({ kind: 'direct-enroll' }, { message: 'joined' });

    expect(assignMock).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
    expect(screen.getByText('Enrollment Successful!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^enrolled$/i })).toBeDisabled();

    act(() => {
      vi.runAllTimers();
    });
    expect(screen.getByText('Learning page')).toBeInTheDocument();
  });

  it('preserves legacy direct enrollment when checkout is disabled', async () => {
    // With STRIPE_ENABLED=false the hook returns direct-enroll even for a paid
    // mentorship; the page must not force a checkout redirect from cached price.
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    submitJoin();
    resolveJoin({ kind: 'direct-enroll' }, { message: 'joined' });

    expect(assignMock).not.toHaveBeenCalled();
    expect(screen.getByText('Enrollment Successful!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^enrolled$/i })).toBeDisabled();
  });

  it('preserves existing handling for a non-409 join failure', async () => {
    joinState.isError = true;
    joinState.error = {
      response: {
        status: 500,
        data: {
          errorCode: 'ERR_INTERNAL_SYSTEM',
          message: 'Backend unavailable',
        },
      },
    };

    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(assignMock).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
    expect(screen.getByText('Enrollment Failed')).toBeInTheDocument();
    expect(screen.getByText('Backend unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Enrollment Successful!')).not.toBeInTheDocument();
  });

  it('shows the normalized backend 409 message without enrollment or Stripe claims', async () => {
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    submitJoin();
    expect(mutateMock).toHaveBeenCalledWith(MENTORSHIP_ID);

    rejectJoin(409, {
      errorCode: 'ERR_CONFLICT',
      message: 'You are already enrolled in this mentorship.',
    });

    expect(screen.getByText('Enrollment needs review')).toBeInTheDocument();
    expect(screen.getByText('You are already enrolled in this mentorship.')).toBeInTheDocument();
    expect(screen.queryByText(JOIN_CONFLICT_MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByText('Enrollment Failed')).not.toBeInTheDocument();
    expect(screen.queryByText('Enrollment Successful!')).not.toBeInTheDocument();
    expect(screen.queryByText('Learning page')).not.toBeInTheDocument();
    expect(assignMock).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
    expect(mutateMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeDisabled();
  });

  it('shows pending-checkout wording verbatim but takes no automatic action', async () => {
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    submitJoin();

    rejectJoin(409, {
      errorCode: 'ERR_BUSINESS_RULE',
      message: 'A checkout session is already pending.',
    });

    expect(screen.getByText('Enrollment needs review')).toBeInTheDocument();
    expect(screen.getByText(/checkout session is already pending/i)).toBeInTheDocument();
    expect(assignMock).not.toHaveBeenCalled();
    expect(screen.queryByText('Learning page')).not.toBeInTheDocument();
    expect(screen.queryByText('Enrollment Successful!')).not.toBeInTheDocument();
    expect(mutateMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the UUID as a string in join calls and learning navigation', async () => {
    mockDetails(0);
    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();

    expect(enrollmentStatusMock).toHaveBeenCalled();
    expect(enrollmentStatusMock.mock.calls[0]?.[0]).toBe(MENTORSHIP_ID);
    expect(typeof enrollmentStatusMock.mock.calls[0]?.[0]).toBe('string');

    submitJoin();

    expect(mutateMock).toHaveBeenCalledWith(MENTORSHIP_ID);
    expect(typeof mutateMock.mock.calls[0]?.[0]).toBe('string');

    resolveJoin({ kind: 'direct-enroll' }, { message: 'joined' });
    act(() => {
      vi.runAllTimers();
    });

    expect(screen.getByText('Learning page')).toBeInTheDocument();
  });

  it('redirects an already-enrolled student to learning and does not render payment CTA', async () => {
    enrollmentStatusMock.mockResolvedValue({ isEnrolled: true, afterEnroll: { id: MENTORSHIP_ID } });

    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(screen.getByText('Learning page')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm enrollment/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Complete Enrollment')).not.toBeInTheDocument();
    expect(mutateMock).not.toHaveBeenCalled();
    expect(detailsMock).toHaveBeenCalledWith(MENTORSHIP_ID, false);
  });

  it('shows loading while enrollment status is being checked and hides payment CTA', () => {
    enrollmentStatusMock.mockReturnValue(new Promise(() => {}));

    renderEnrollPage();

    expect(screen.getByText('Checking enrollment status...')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm enrollment/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Complete Enrollment')).not.toBeInTheDocument();
  });

  it('shows safe error with retry when enrollment check fails and does not expose payment CTA', async () => {
    enrollmentStatusMock.mockRejectedValueOnce({
      response: { status: 500, data: { message: 'Status check failed' } },
    });
    enrollmentStatusMock.mockResolvedValueOnce({ isEnrolled: false, afterEnroll: null });

    renderEnrollPage();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(screen.getByText('Unable to verify enrollment status')).toBeInTheDocument();
    expect(screen.getByText('Status check failed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm enrollment/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
  });

  it('checks enrollment per mentorship ID (no cross-id reuse)', async () => {
    const otherId = '11111111-2222-3333-4444-555555555555';
    enrollmentStatusMock.mockImplementation(async (id: string) => {
      if (id === MENTORSHIP_ID) return { isEnrolled: false, afterEnroll: null };
      if (id === otherId) return { isEnrolled: true, afterEnroll: { id: otherId } };
      return { isEnrolled: false, afterEnroll: null };
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/mentorships/${MENTORSHIP_ID}/enroll`]}>
          <Routes>
            <Route path="/mentorships/:mentorshipId/enroll" element={<EnrollMentorship />} />
            <Route path="/student/learning/:mentorshipId" element={<div>Learning page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    expect(screen.queryByText('Learning page')).not.toBeInTheDocument();
    unmount();

    const queryClient2 = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient2}>
        <MemoryRouter initialEntries={[`/mentorships/${otherId}/enroll`]}>
          <Routes>
            <Route path="/mentorships/:mentorshipId/enroll" element={<EnrollMentorship />} />
            <Route path="/student/learning/:mentorshipId" element={<div>Learning page other</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByText('Learning page other')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm enrollment/i })).not.toBeInTheDocument();
    expect(enrollmentStatusMock).toHaveBeenCalledWith(MENTORSHIP_ID, expect.anything());
    expect(enrollmentStatusMock).toHaveBeenCalledWith(otherId, expect.anything());
  });
});

