import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../api', () => ({ default: { get: getMock } }));

import {
  ADMIN_USERS_ROLE_COUNT_KEY,
  useAdminUsersRoleCount,
} from '../Admindashboardservice';

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

function roleResponse(totalElements: number, content: unknown[] = []) {
  return {
    data: {
      apiResponse: {
        users: {
          content,
          page: 0,
          size: 1,
          totalElements,
          totalPages: totalElements,
        },
        message: 'Role users retrieved successfully',
      },
    },
  };
}

describe('useAdminUsersRoleCount', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it.each([
    ['MENTOR', 9],
    ['STUDENT', 8],
  ] as const)(
    'requests the global %s total with page=0 and size=1',
    async (role, total) => {
      getMock.mockResolvedValue(roleResponse(total, [{ id: 'one-row' }]));
      const queryClient = createQueryClient();

      const { result } = renderHook(() => useAdminUsersRoleCount(role), {
        wrapper: createWrapper(queryClient),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(result.current.data).toBe(total);
      expect(getMock).toHaveBeenCalledTimes(1);
      expect(getMock).toHaveBeenCalledWith(`api/v1/admin/users/role/${role}`, {
        params: { page: 0, size: 1 },
      });
    },
  );

  it('uses a dedicated query key and the approved cache settings', async () => {
    getMock.mockResolvedValue(roleResponse(9));
    const queryClient = createQueryClient();

    const { result } = renderHook(() => useAdminUsersRoleCount('MENTOR'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const entry = queryClient.getQueryCache().find({
      queryKey: [...ADMIN_USERS_ROLE_COUNT_KEY, 'MENTOR'],
    });

    const options = entry?.options as
      | {
          staleTime?: number;
          gcTime?: number;
          refetchOnWindowFocus?: boolean;
        }
      | undefined;

    expect(options?.staleTime).toBe(5 * 60 * 1000);
    expect(options?.gcTime).toBe(15 * 60 * 1000);
    expect(options?.refetchOnWindowFocus).toBe(false);
  });

  it.each([
    [
      'missing totalElements',
      { data: { apiResponse: { users: { content: [], page: 0, size: 1 } } } },
    ],
    [
      'non-numeric totalElements',
      { data: { apiResponse: { users: { content: [], totalElements: '8' } } } },
    ],
    ['negative totalElements', roleResponse(-1)],
  ])('treats %s as an error', async (_label, malformedResponse) => {
    getMock.mockResolvedValue(malformedResponse);
    const queryClient = createQueryClient();

    const { result } = renderHook(() => useAdminUsersRoleCount('STUDENT'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });
});
