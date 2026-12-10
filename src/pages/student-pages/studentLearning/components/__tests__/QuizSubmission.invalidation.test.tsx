/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuizSubmission from '../QuizSubmission';
import { mentorshipDetailsKeys } from '../../../../../services/student-roleService/mentorshipDetails.api';
import { LEARNING_KEYS } from '../../../../../hooks/student-roleHooks/Usemylearning';

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';
const WEEK_ID = '11111111-1111-4111-8111-111111111111';
const QUIZ_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));

const getQuizDetails = vi.fn();
const getQuizQuestions = vi.fn();
const submitQuizAnswers = vi.fn();
const getMyAnswers = vi.fn();
vi.mock('../../../../../services/student-roleService/quizService', () => ({
  getQuizDetails: (...args: any[]) => getQuizDetails(...args),
  getQuizQuestions: (...args: any[]) => getQuizQuestions(...args),
  submitQuizAnswers: (...args: any[]) => submitQuizAnswers(...args),
  getMyAnswers: (...args: any[]) => getMyAnswers(...args),
}));

vi.mock('../../../../../utils/logger', () => ({ default: { error: vi.fn() } }));

function renderQuiz(invalidateSpy: (args: unknown) => void) {
  const queryClient = new QueryClient();
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(async (args) => {
    invalidateSpy(args);
    return undefined;
  });

  render(
    <QueryClientProvider client={queryClient}>
      <QuizSubmission quizId={QUIZ_ID} mentorshipId={MENTORSHIP_ID} weekId={WEEK_ID} />
    </QueryClientProvider>
  );
}

async function takeAndSubmitQuiz() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /start quiz/i }));
  await user.click(await screen.findByText('Second option'));
  await user.click(screen.getByRole('button', { name: /review answers/i }));
  await user.click(await screen.findByRole('button', { name: /submit quiz/i }));
}

describe('QuizSubmission progress invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getQuizDetails.mockResolvedValue({
      id: QUIZ_ID,
      title: 'Quiz One',
      durationMinutes: 10,
      description: null,
      status: 'PUBLISHED',
      submissions: 0,
      averageScore: 0,
      totalPoints: 10,
    });
    getQuizQuestions.mockResolvedValue([
      {
        id: 'q1',
        text: 'Question?',
        points: 1,
        optionA: 'First option',
        optionB: 'Second option',
        optionC: 'Third option',
        optionD: 'Fourth option',
      },
    ]);
  });

  it('invalidates content, week and MyLearning after a successful submission', async () => {
    submitQuizAnswers.mockResolvedValue({
      message: 'submitted',
      'Student details': {
        id: 's1',
        studentId: 'st1',
        studentName: 'Student',
        score: 1,
        totalPoints: 1,
        status: 'PASSED',
      },
    });
    const invalidateSpy = vi.fn();
    renderQuiz(invalidateSpy);

    await takeAndSubmitQuiz();

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: mentorshipDetailsKeys.content(MENTORSHIP_ID),
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.overview(MENTORSHIP_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.weekContent(WEEK_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: LEARNING_KEYS.statsRoot });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: LEARNING_KEYS.mentorshipsRoot });
  });

  it('does not invalidate completion caches when the submission fails', async () => {
    submitQuizAnswers.mockRejectedValue(new Error('network down'));
    const invalidateSpy = vi.fn();
    renderQuiz(invalidateSpy);

    await takeAndSubmitQuiz();

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalled();
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
