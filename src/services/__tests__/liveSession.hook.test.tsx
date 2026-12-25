import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLiveSessionById, liveSessionKeys, useLiveSession } from '../mentorshipsContent/liveSession';

const apiMock = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api', () => ({ default: apiMock }));

const SESSION_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeWrapper(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useLiveSession', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
  });

  it('fetches details using the selected session ID and key', async () => {
    apiMock.get.mockResolvedValue({
      data: {
        apiResponse: {
          'Session fetched successfully': {
            sessionId: SESSION_A,
            sessionTitle: 'Session A',
            sessionStartDate: '2026-12-09T09:00:00',
            sessionStatus: 'ENDED',
          },
        },
      },
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = renderHook(() => useLiveSession(SESSION_A), {
      wrapper: makeWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.data?.sessionStatus).toBe('ENDED'));
    expect(apiMock.get).toHaveBeenCalledWith(`api/v1/liveSession/${SESSION_A}`);
    expect(queryClient.getQueryData(liveSessionKeys.detail(SESSION_A))).toMatchObject({ sessionId: SESSION_A });
  });

  it('does not fetch when the session ID is missing', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = renderHook(() => useLiveSession(''), {
      wrapper: makeWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(apiMock.get).not.toHaveBeenCalled();
  });

  it('uses independent cache keys for different session IDs', () => {
    expect(liveSessionKeys.detail(SESSION_A)).not.toEqual(liveSessionKeys.detail(SESSION_B));
  });

  it('preserves API errors instead of creating live data', async () => {
    const error = new Error('Session unavailable');
    apiMock.get.mockRejectedValue(error);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = renderHook(() => useLiveSession(SESSION_A), {
      wrapper: makeWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBe('Session unavailable');
  });

  it('keeps the existing detail fetch function reusable', async () => {
    apiMock.get.mockResolvedValue({
      data: {
        apiResponse: {
          'Session fetched successfully': {
            sessionId: SESSION_B,
            sessionTitle: 'Session B',
            sessionStartDate: '2026-12-10T09:00:00',
            sessionStatus: 'LIVE',
          },
        },
      },
    });

    await expect(getLiveSessionById(SESSION_B)).resolves.toMatchObject({
      sessionId: SESSION_B,
      sessionStatus: 'LIVE',
    });
  });
});
