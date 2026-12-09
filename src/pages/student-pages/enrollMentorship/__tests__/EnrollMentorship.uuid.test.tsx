import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { detailsMock, mutateMock, joinState, enrollmentStatusMock } = vi.hoisted(() => ({
  detailsMock: vi.fn(),
  mutateMock: vi.fn(),
  joinState: {
    isPending: false,
    isSuccess: false,
    isError: false,
    error: null as unknown,
  },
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
  useJoinMentorship: () => ({ mutate: mutateMock, ...joinState }),
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => null,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => null,
}));

vi.mock('../../../../components/common/LoadingSpinner', () => ({
  default: () => null,
}));

import EnrollMentorship from '../EnrollMentorship';

const MENTORSHIP_ID = '88bef39c-b25c-4089-af25-49dcaaa18711';

const renderEnrollPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/mentorships/${MENTORSHIP_ID}/enroll`]}>
        <Routes>
          <Route path="/mentorships/:mentorshipId/enroll" element={<EnrollMentorship />} />
          <Route path="/student/learning/:mentorshipId" element={<div>Learning page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, 'scrollTo', { value: vi.fn(), writable: true });
  detailsMock.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
  });
  enrollmentStatusMock.mockResolvedValue({ isEnrolled: false, afterEnroll: null });
  joinState.isPending = false;
  joinState.isSuccess = false;
  joinState.isError = false;
  joinState.error = null;
});

describe('EnrollMentorship UUID route', () => {
  it('accepts a UUID route param and enrolls with the unchanged id', async () => {
    renderEnrollPage();
    await act(async () => { await Promise.resolve(); });

    expect(await screen.findByRole('button', { name: /confirm enrollment/i })).toBeInTheDocument();
    expect(detailsMock).toHaveBeenCalledWith(MENTORSHIP_ID, true);
    expect(screen.queryByText('Invalid mentorship ID')).not.toBeInTheDocument();

    const confirm = screen.getByRole('button', { name: /confirm enrollment/i });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    expect(mutateMock).toHaveBeenCalledWith(MENTORSHIP_ID);
  });

  it('renders the normalized backend message when enrollment fails', async () => {
    joinState.isError = true;
    joinState.error = {
      response: {
        status: 500,
        data: {
          errorCode: 'ERR_INTERNAL_SYSTEM',
          message: 'An unexpected system error occurred. Please try again.',
        },
      },
    };

    renderEnrollPage();
    expect(await screen.findByText('Enrollment Failed')).toBeInTheDocument();
    expect(screen.getByText('An unexpected system error occurred. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText(/Request failed with status code/)).not.toBeInTheDocument();
  });

  it('renders the normalized backend message when details loading fails', async () => {
    detailsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: { errorCode: 'ERR_RESOURCE_NOT_FOUND', message: 'Mentorship not found.' },
    });

    renderEnrollPage();
    expect(await screen.findByText('Unable to load mentorship')).toBeInTheDocument();
    expect(screen.getByText('Mentorship not found.')).toBeInTheDocument();
    expect(screen.queryByText('Invalid mentorship ID')).not.toBeInTheDocument();
  });
});
