import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { TaskResponseContent, TaskStatistics, TaskSubmissionItem } from '../../services/mentorshipsContent/task';
import { useTaskDetail } from '../useTaskDetail';

const getTaskStatistics = vi.fn();
const getTaskById = vi.fn();

vi.mock('react-router-dom', () => ({
  useParams: () => ({ taskId: 'task-1' }),
}));

vi.mock('../../store/authStore', () => ({
  useAuthStore: (selector: (state: { token: string }) => unknown) => selector({ token: 'token' }),
}));

vi.mock('../../services/mentorshipsContent/task', () => ({
  getTaskStatistics: (...args: unknown[]) => getTaskStatistics(...args),
  getTaskById: (...args: unknown[]) => getTaskById(...args),
}));

vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn() },
}));

const task: TaskResponseContent = {
  id: 'task-1',
  title: 'Task',
  status: 'PUBLISHED',
};

const makeSubmission = (index: number, status: 'SUBMITTED' | 'GRADED'): TaskSubmissionItem => ({
  submissionId: `submission-${index}`,
  taskId: 'task-1',
  studentId: `student-${index}`,
  studentFullName: `Student ${index}`,
  fileUrl: null,
  uploadedFilePath: null,
  submittedAt: '2026-01-01T00:00:00Z',
  isLate: false,
  status,
  rawScore: status === 'GRADED' ? 10 : null,
  finalScore: status === 'GRADED' ? 10 : null,
  feedback: null,
});

const makeStats = (
  totalSubmissions: number,
  pendingReview: number,
  content: TaskSubmissionItem[] = [],
): TaskStatistics => ({
  status: 'PUBLISHED',
  taskTitle: 'Task',
  totalStudents: 2,
  totalSubmissions,
  pendingReview,
  createdAt: '2026-01-01T00:00:00Z',
  deadLine: null,
  totalPoints: 10,
  taskSubmissionResponsePageResponse: {
    content,
    page: 0,
    size: 6,
    totalElements: totalSubmissions,
    totalPages: totalSubmissions === 0 ? 0 : Math.ceil(totalSubmissions / 6),
  },
});

const renderTaskDetailHook = async (stats: TaskStatistics | null) => {
  getTaskStatistics.mockResolvedValue(stats);
  getTaskById.mockResolvedValue(task);

  const rendered = renderHook(() => useTaskDetail());
  await waitFor(() => expect(rendered.result.current.loading).toBe(false));
  return rendered;
};

describe('useTaskDetail gradedCount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    { name: 'one graded submission', stats: makeStats(1, 0, [makeSubmission(1, 'GRADED')]), expected: 1 },
    { name: 'two graded submissions', stats: makeStats(2, 0, [makeSubmission(1, 'GRADED'), makeSubmission(2, 'GRADED')]), expected: 2 },
    { name: 'one graded and one pending submission', stats: makeStats(2, 1, [makeSubmission(1, 'GRADED'), makeSubmission(2, 'SUBMITTED')]), expected: 1 },
    { name: 'no submissions', stats: makeStats(0, 0), expected: 0 },
  ])('$name returns Completed $expected', async ({ stats, expected }) => {
    const { result } = await renderTaskDetailHook(stats);

    expect(result.current.gradedCount).toBe(expected);
  });

  it('uses aggregate statistics instead of the six-row current page', async () => {
    const currentPage = Array.from({ length: 6 }, (_, index) => makeSubmission(index, 'GRADED'));
    const { result } = await renderTaskDetailHook(makeStats(10, 2, currentPage));

    expect(result.current.gradedCount).toBe(8);

    act(() => {
      result.current.setPage(1);
      result.current.setSearchQuery('Student 1');
      result.current.setStatusFilter('GRADED');
    });

    expect(result.current.gradedCount).toBe(8);
  });

  it('keeps the global Completed count independent of search and status filters', async () => {
    const { result } = await renderTaskDetailHook(
      makeStats(2, 1, [makeSubmission(1, 'GRADED'), makeSubmission(2, 'SUBMITTED')]),
    );

    act(() => {
      result.current.setSearchQuery('No matching student');
      result.current.setStatusFilter('SUBMITTED');
    });

    expect(result.current.submissions).toHaveLength(0);
    expect(result.current.gradedCount).toBe(1);
  });

  it('returns zero when statistics are missing', async () => {
    const { result } = await renderTaskDetailHook(null);

    expect(result.current.gradedCount).toBe(0);
  });

  it('does not return a negative count when pending exceeds submissions', async () => {
    const { result } = await renderTaskDetailHook(makeStats(1, 3));

    expect(result.current.gradedCount).toBe(0);
  });
});
