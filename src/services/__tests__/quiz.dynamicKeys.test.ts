import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import { getQuizDetails as getStudentQuizDetails, getQuizQuestions } from '../student-roleService/quizService';
import {
  getMentorshipQuizzesOverview,
  getQuestionById,
  getQuestionsByQuizId,
  getQuizDetails as getMentorQuizDetails,
  getQuizOverview,
  filterQuizzes,
} from '../mentorshipsContent/quiz';

describe('BC-08 Batch 6 - quiz dynamic key extraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMock.get.mockReset();
    apiMock.post.mockReset();
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
  });

  it('extracts student quiz details from "Quiz Details"', async () => {
    const quiz = { id: '1', title: 'Quiz' };
    apiMock.get.mockResolvedValue({ data: { apiResponse: { 'Quiz Details': quiz } } });

    await expect(getStudentQuizDetails('1')).resolves.toEqual(quiz);
  });

  it('extracts student quiz questions from "Quiz Questions"', async () => {
    const questions = [{ id: '10', text: 'Q1' }];
    apiMock.get.mockResolvedValue({ data: { apiResponse: { 'Quiz Questions': questions } } });

    await expect(getQuizQuestions('7')).resolves.toEqual(questions);
  });

  it('extracts mentor quiz details from "Quiz Details" and preserves fallback behavior', async () => {
    const quiz = { id: '1', title: 'Quiz', durationMinutes: 10, description: '', status: 'DRAFT', submissions: 0, averageScore: 0 };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': quiz } } });
    await expect(getMentorQuizDetails('1')).resolves.toEqual(quiz);

    const fallback = { id: '2', title: 'Fallback', durationMinutes: 5, description: '', status: 'DRAFT', submissions: 0, averageScore: 0 };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: fallback } });
    await expect(getMentorQuizDetails('2')).resolves.toEqual(fallback);
  });

  it('extracts quiz overview keys: "Quiz Details", "Mentorship Details", "Quizzes"', async () => {
    const overview = { quizStatistics: {}, submissions: [] };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Details': overview } } });
    await expect(getQuizOverview('1')).resolves.toEqual(overview);

    const mentorship = { quizOverviewDtoPageResponse: { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0 }, quizDashboardDTO: {} };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Mentorship Details': mentorship } } });
    await expect(getMentorshipQuizzesOverview('2')).resolves.toEqual(mentorship);

    const quizzes = { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0 };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { Quizzes: quizzes } } });
    await expect(filterQuizzes('3')).resolves.toEqual(quizzes);
  });

  it('extracts question keys and preserves empty-array behavior for "Quiz Questions"', async () => {
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Quiz Questions': undefined, message: 'ok' } } });
    await expect(getQuestionsByQuizId('5')).resolves.toEqual({ questions: [], message: 'ok' });

    const question = { id: '9', text: 'Q', points: 1, correctAnswer: 'A', optionA: 'A', optionB: 'B', optionC: 'C', optionD: 'D' };
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: { 'Question Details': question } } });
    await expect(getQuestionById('9')).resolves.toEqual(question);
  });

  it('throws contextual errors for missing/malformed required quiz keys', async () => {
    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: {} } });
    await expect(getStudentQuizQuestionsMissing()).rejects.toThrow('Missing required key "Quiz Questions" in student quiz questions apiResponse');

    apiMock.get.mockResolvedValueOnce({ data: { apiResponse: [] } });
    await expect(getQuizOverview('1')).rejects.toThrow('Expected quiz overview apiResponse to be an object when reading required key "Quiz Details"');
  });
});

async function getStudentQuizQuestionsMissing() {
  return getQuizQuestions('99');
}
