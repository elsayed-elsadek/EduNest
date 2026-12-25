import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../../store/authStore';

const EMAIL = 'student@example.com';
const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';

const { getMyLearningMock } = vi.hoisted(() => ({
  getMyLearningMock: vi.fn(),
}));

vi.mock('../../../services/student-roleService/Mylearningservice', () => ({
  getMyLearning: getMyLearningMock,
  getAchievements: vi.fn(),
}));

import { useMyLearning, useMyLearningStats } from '../Usemylearning';

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return wrapper;
}

const mentorship = {
  mentorshipId: MENTORSHIP_ID,
  title: 'Advanced React',
  subtitle: 'Build production UIs',
  category: 'Frontend',
  difficultyLevel: 'INTERMEDIATE',
  coverImageUrl: null,
  totalPoints: 100,
  progressPercentage: 37,
  totalTasks: 5,
  submittedTasks: 3,
  totalQuizzes: 4,
  submittedQuizzes: 2,
  totalProjects: 2,
  submittedProjects: 1,
  totalLectures: 8,
  status: 'ACTIVE',
};

function buildResponse(overrides: {
  content?: unknown[];
  completedMentorships?: number;
  averageProgress?: number;
  totalPoints?: number;
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
} = {}) {
  return {
    apiResponse: {
      data: {
        completedMentorships: overrides.completedMentorships ?? 2,
        averageProgress: overrides.averageProgress ?? 64.6,
        totalPoints: overrides.totalPoints ?? 1250,
        mentorships: {
          content: overrides.content ?? [mentorship],
          page: overrides.page ?? 0,
          size: overrides.size ?? 3,
          totalElements: overrides.totalElements ?? 1,
          totalPages: overrides.totalPages ?? 1,
        },
      },
    },
  };
}

beforeEach(() => {
  getMyLearningMock.mockReset();
  useAuthStore.setState({ userEmail: EMAIL });
});

describe('useMyLearning progress mapping', () => {
  it('maps task, quiz, project, lecture total and progress directly from the backend', async () => {
    getMyLearningMock.mockResolvedValue(buildResponse());

    const { result } = renderHook(() => useMyLearning(0, 3), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    const mapped = result.current.mentorships[0];
    expect(mapped.stats.tasks).toEqual({ done: 3, total: 5 });
    expect(mapped.stats.quiz).toEqual({ done: 2, total: 4 });
    expect(mapped.stats.proj).toEqual({ done: 1, total: 2 });
    expect(mapped.stats.lect).toEqual({ done: null, total: 8 });
    expect(mapped.progress).toBe(37);
  });

  it('preserves each mentorship progress percentage independently', async () => {
    getMyLearningMock.mockResolvedValue(
      buildResponse({
        content: [mentorship, { ...mentorship, mentorshipId: 'second-mentorship', progressPercentage: 81 }],
      })
    );

    const { result } = renderHook(() => useMyLearning(0, 3), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.mentorships.map(item => item.progress)).toEqual([37, 81]);
  });

  it('marks lecture completion as unavailable instead of fabricating zero', async () => {
    getMyLearningMock.mockResolvedValue(buildResponse());

    const { result } = renderHook(() => useMyLearning(0, 3), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.mentorships[0].stats.lect.done).toBeNull();
    expect(result.current.mentorships[0].stats.lect.done).not.toBe(0);
  });
});

describe('useMyLearningStats aggregate mapping', () => {
  it('maps aggregate stats from top-level backend fields', async () => {
    getMyLearningMock.mockResolvedValue(buildResponse());

    const { result } = renderHook(() => useMyLearningStats(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.stats).toMatchObject({
      completedCount: 2,
      averageProgress: 65,
      totalPoints: 1250,
    });
  });

  it('uses top-level aggregate fields even when the page content is empty', async () => {
    getMyLearningMock.mockResolvedValue(
      buildResponse({ content: [], completedMentorships: 4, averageProgress: 71.8, totalPoints: 900 })
    );

    const { result } = renderHook(() => useMyLearningStats(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.stats).toMatchObject({
      completedCount: 4,
      averageProgress: 72,
      totalPoints: 900,
    });
  });

  it('handles empty enrollment data safely', async () => {
    getMyLearningMock.mockResolvedValue(
      buildResponse({
        content: [],
        completedMentorships: 0,
        averageProgress: 0,
        totalPoints: 0,
        totalElements: 0,
        totalPages: 0,
      })
    );

    const { result } = renderHook(
      () => ({
        stats: useMyLearningStats(),
        list: useMyLearning(0, 3),
      }),
      { wrapper: makeWrapper() }
    );

    await waitFor(() => {
      expect(result.current.stats.loading).toBe(false);
      expect(result.current.list.loading).toBe(false);
    });

    expect(result.current.stats.stats).toMatchObject({
      completedCount: 0,
      averageProgress: 0,
      totalPoints: 0,
    });
    expect(result.current.list.mentorships).toEqual([]);
    expect(result.current.list.totalElements).toBe(0);
  });
});

describe('useMyLearning pagination', () => {
  it('returns only the current page and preserves backend pagination metadata', async () => {
    getMyLearningMock.mockResolvedValue(
      buildResponse({
        content: [
          mentorship,
          { ...mentorship, mentorshipId: '11111111-1111-4111-8111-111111111111' },
        ],
        page: 1,
        size: 3,
        totalElements: 8,
        totalPages: 3,
      })
    );

    const { result } = renderHook(() => useMyLearning(1, 3), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.mentorships).toHaveLength(2);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.totalElements).toBe(8);
    expect(getMyLearningMock).toHaveBeenCalledWith(1, 3);
  });
});
