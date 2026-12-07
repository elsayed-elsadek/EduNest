import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import { createQuiz, updateQuiz, getQuizDetails, getMentorshipQuizzesOverview, getQuizOverview } from '../mentorshipsContent/quiz';

const quizDetails = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Quiz 1',
  description: 'Desc',
  durationMinutes: 15,
  status: 'DRAFT' as const,
  closeAt: null,
  submissions: 0,
  averageScore: 0,
  totalPoints: 0,
};

describe('quiz service contract (Q1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMock.get.mockReset();
    apiMock.post.mockReset();
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
  });

  it('creates DRAFT quiz with explicit payload and extracts Quiz Details', async () => {
    apiMock.post.mockResolvedValue({ data: { apiResponse: { message: 'Quiz created successfully', 'Quiz Details': quizDetails } } });

    const result = await createQuiz({
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Quiz 1',
      description: 'Desc',
      durationMinutes: 15,
    });

    expect(apiMock.post).toHaveBeenCalledWith('api/v1/quiz', {
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Quiz 1',
      description: 'Desc',
      durationMinutes: 15,
      status: 'DRAFT',
    });
    expect(result).toEqual(quizDetails);
    expect(result.id).toBe(quizDetails.id);
  });

  it('creates PUBLISHED quiz with closeAt', async () => {
    const published = { ...quizDetails, status: 'PUBLISHED' as const, closeAt: '2026-12-10 10:00:00' };
    apiMock.post.mockResolvedValue({ data: { apiResponse: { message: 'Quiz created successfully', 'Quiz Details': published } } });

    const result = await createQuiz({
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Quiz 1',
      description: 'Desc',
      durationMinutes: 15,
      closeAt: '2026-12-10 10:00:00',
      status: 'PUBLISHED',
    });

    expect(apiMock.post).toHaveBeenCalledWith('api/v1/quiz', {
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Quiz 1',
      description: 'Desc',
      durationMinutes: 15,
      closeAt: '2026-12-10 10:00:00',
      status: 'PUBLISHED',
    });
    expect(result.status).toBe('PUBLISHED');
    expect(result.closeAt).toBe('2026-12-10 10:00:00');
  });

  it('updates draft to published with closeAt and extracts Quiz Details', async () => {
    const published = { ...quizDetails, status: 'PUBLISHED' as const, closeAt: '2026-12-10 10:00:00' };
    apiMock.patch.mockResolvedValue({ data: { apiResponse: { message: 'Quiz updated successfully', 'Quiz Details': published } } });

    const result = await updateQuiz(quizDetails.id, { status: 'PUBLISHED', closeAt: '2026-12-10 10:00:00' });

    expect(apiMock.patch).toHaveBeenCalledWith(`api/v1/quiz/${quizDetails.id}`, { status: 'PUBLISHED', closeAt: '2026-12-10 10:00:00' });
    expect(result.id).toBe(quizDetails.id);
    expect(result.status).toBe('PUBLISHED');
  });

  it('forwards ISO local closeAt unchanged with PUBLISHED status in same PATCH request', async () => {
    const closeAt = '2099-12-10T10:30:00';
    const published = { ...quizDetails, status: 'PUBLISHED' as const, closeAt };
    apiMock.patch.mockResolvedValue({ data: { apiResponse: { message: 'Quiz updated successfully', 'Quiz Details': published } } });

    const result = await updateQuiz('33333333-3333-3333-3333-333333333333', { status: 'PUBLISHED', closeAt });

    expect(apiMock.patch).toHaveBeenCalledTimes(1);
    expect(apiMock.patch).toHaveBeenCalledWith('api/v1/quiz/33333333-3333-3333-3333-333333333333', {
      status: 'PUBLISHED',
      closeAt,
    });
    expect(result.closeAt).toBe(closeAt);
  });

  it('preserves real UUID id and throws on missing/malformed id', async () => {
    apiMock.post.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': { ...quizDetails, id: '  abc-uuid  ' } } } });
    await expect(createQuiz({ weekId: 'w', title: 't', description: 'd', durationMinutes: 1 })).resolves.toMatchObject({ id: 'abc-uuid' });

    apiMock.post.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': { ...quizDetails, id: '' } } } });
    await expect(createQuiz({ weekId: 'w', title: 't', description: 'd', durationMinutes: 1 })).rejects.toThrow(/Missing or invalid quiz ID/);

    apiMock.patch.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': { ...quizDetails, id: 123 } } } });
    await expect(updateQuiz('id', { title: 'x' })).rejects.toThrow(/Missing or invalid quiz ID/);
  });

  it('throws contextual errors for missing/malformed Quiz Details envelope', async () => {
    apiMock.post.mockResolvedValueOnce({ data: { apiResponse: {} } });
    await expect(createQuiz({ weekId: 'w', title: 't', description: 'd', durationMinutes: 1 })).rejects.toThrow(/Missing required key "Quiz Details" in create quiz apiResponse/);

    apiMock.patch.mockResolvedValueOnce({ data: { apiResponse: [] } });
    await expect(updateQuiz('id', { title: 'x' })).rejects.toThrow(/Expected update quiz apiResponse apiResponse to be an object/);
  });

  it('getQuizDetails still reads Quiz Details and preserves fallback behavior', async () => {
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': quizDetails } } });
    await expect(getQuizDetails('1')).resolves.toEqual(quizDetails);

    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { ...quizDetails } } });
    await expect(getQuizDetails('2')).resolves.toEqual(quizDetails);
  });

  it('accepts CLOSED status in overview and statistics responses (contract typing/alignment)', async () => {
    apiMock.get.mockResolvedValueOnce({
      data: {
        apiResponse: {
          'Mentorship Details': {
            quizDashboardDTO: { totalQuizzes: 1, publishedCount: 0, draftCount: 0, averageScore: 0 },
            quizOverviewDtoPageResponse: {
              content: [{ id: 'q-closed', title: 'Closed Quiz', status: 'CLOSED', submissions: 2, averageScore: 80 }],
              page: 0, size: 6, totalElements: 1, totalPages: 1,
            },
          },
        },
      },
    });
    const overview = await getMentorshipQuizzesOverview('m1', 0, 6);
    expect(overview.quizOverviewDtoPageResponse.content[0].status).toBe('CLOSED');

    apiMock.get.mockResolvedValueOnce({
      data: {
        apiResponse: {
          'Quiz Details': {
            quizStatistics: { quizTitle: 'Closed Quiz', status: 'CLOSED', totalStudents: 1, totalSubmissions: 1, averageScore: 80, totalQuestions: 2, totalPoints: 10 },
            submissions: [],
          },
        },
      },
    });
    const stats = await getQuizOverview('q-closed', 0, 6);
    expect(stats.quizStatistics.status).toBe('CLOSED');
  });
});
