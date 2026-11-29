import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, postMock, toastMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  toastMock: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../../api', () => ({ default: { get: getMock, post: postMock } }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));

import {
  fetchMentorshipDetails,
  fetchMentorshipOverview,
} from '../mentorshipDetails.api';
import { joinMentorship, useJoinMentorship } from '../enrollMentorship';

const mentorshipId = '4e94db37-c724-4beb-a7a5-4136aa64b7d9';
const relatedMentorshipId = '26a24c4a-f2f5-4cb1-92af-111ac540ddc2';

describe('mentorship UUID flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockReset();
    postMock.mockReset();
  });

  it('preserves UUIDs in detail and related mentorship response mappers', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: {
              id: mentorshipId,
              topMentorMentorships: [{ id: relatedMentorshipId }],
            },
          },
        },
      },
    });

    const details = await fetchMentorshipDetails(mentorshipId);

    expect(details.id).toBe(mentorshipId);
    expect(details.topMentorMentorships[0].id).toBe(relatedMentorshipId);
  });

  it('uses the UUID unchanged in the overview request URL', async () => {
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: null, afterEnroll: null } } },
    });

    await fetchMentorshipOverview(mentorshipId);

    expect(getMock).toHaveBeenCalledWith(
      `/api/v1/student/mentorships/${mentorshipId}/overview`,
      {
        params: { topMentorshipsLimit: 3, UpcomingPage: 0, UpcomingSize: 5 },
        signal: undefined,
      },
    );
  });

  it('uses the UUID unchanged in the join request URL', async () => {
    postMock.mockResolvedValue({ data: { apiResponse: { message: 'joined' } } });

    await expect(joinMentorship(mentorshipId)).resolves.toEqual({ message: 'joined' });

    expect(postMock).toHaveBeenCalledWith(`/api/v1/mentorship/${mentorshipId}/join`);
  });

  it('preserves checkoutUrl from the backend apiResponse', async () => {
    const checkoutUrl = 'https://checkout.stripe.com/c/pay/cs_test_123#sid';
    postMock.mockResolvedValue({
      data: { apiResponse: { message: 'Checkout session created', checkoutUrl } },
    });

    await expect(joinMentorship(mentorshipId)).resolves.toEqual({
      message: 'Checkout session created',
      checkoutUrl,
    });

    expect(postMock).toHaveBeenCalledWith(`/api/v1/mentorship/${mentorshipId}/join`);
  });

  it('surfaces the normalized backend message instead of axios internals', async () => {
    const backendMessage = 'An unexpected system error occurred. Please try again.';
    postMock.mockRejectedValue({
      response: {
        status: 500,
        data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: backendMessage },
      },
    });
    const onError = vi.fn();
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useJoinMentorship({ onError }), { wrapper });
    act(() => { result.current.mutate(mentorshipId); });

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith(backendMessage);
    });
    expect(onError).toHaveBeenCalledWith(backendMessage);
    expect(String(toastMock.error.mock.calls[0]?.[0])).not.toMatch(/status code|ERR_BAD_RESPONSE/i);
  });
});
