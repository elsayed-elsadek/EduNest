import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getMentorshipDetail } from '../../../../../services/mentorDashboardService';
import { useMentorshipBreadcrumb } from '../useMentorshipBreadcrumb';

vi.mock('../../../../../services/mentorDashboardService', () => ({
  getMentorshipDetail: vi.fn(),
}));

const mockedGetMentorshipDetail = vi.mocked(getMentorshipDetail);

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useMentorshipBreadcrumb', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('retrieves and normalizes the mentorship title by ID', async () => {
    mockedGetMentorshipDetail.mockResolvedValue({ id: 'm1', title: '  Frontend Engineering  ' });

    const { result } = renderHook(() => useMentorshipBreadcrumb('m1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.mentorshipTitle).toBe('Frontend Engineering');
    expect(mockedGetMentorshipDetail).toHaveBeenCalledWith('m1');
  });

  it('returns no title for an empty mentorship title', async () => {
    mockedGetMentorshipDetail.mockResolvedValue({ id: 'm1', title: '   ' });

    const { result } = renderHook(() => useMentorshipBreadcrumb('m1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.mentorshipTitle).toBeUndefined();
  });

  it('does not query when the mentorship ID is missing', () => {
    const { result } = renderHook(() => useMentorshipBreadcrumb(), {
      wrapper: createWrapper(),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedGetMentorshipDetail).not.toHaveBeenCalled();
  });

  it('does not expose a title while mentorship data is loading', () => {
    mockedGetMentorshipDetail.mockImplementation(() => new Promise(() => undefined));

    const { result } = renderHook(() => useMentorshipBreadcrumb('m1'), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.mentorshipTitle).toBeUndefined();
  });

  it('exposes an error without throwing when the mentorship request fails', async () => {
    mockedGetMentorshipDetail.mockRejectedValue(new Error('Mentorship unavailable'));

    const { result } = renderHook(() => useMentorshipBreadcrumb('m1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.mentorshipTitle).toBeUndefined();
  });
});
