/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssignmentSubmission from '../AssignmentSubmission';
import { mentorshipDetailsKeys } from '../../../../../services/student-roleService/mentorshipDetails.api';
import { LEARNING_KEYS } from '../../../../../hooks/student-roleHooks/Usemylearning';

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';
const WEEK_ID = '11111111-1111-4111-8111-111111111111';
const TASK_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));

const getStudentTaskDetails = vi.fn();
const submitTask = vi.fn();
vi.mock('../../../../../services/student-roleService/submitTask', () => ({
  getStudentTaskDetails: (...args: any[]) => getStudentTaskDetails(...args),
  submitTask: (...args: any[]) => submitTask(...args),
}));

vi.mock('../../../../../utils/logger', () => ({ default: { error: vi.fn() } }));

function renderAssignment(invalidateSpy: (args: unknown) => void) {
  const queryClient = new QueryClient();
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(async (args) => {
    invalidateSpy(args);
    return undefined;
  });

  render(
    <QueryClientProvider client={queryClient}>
      <AssignmentSubmission taskId={TASK_ID} mentorshipId={MENTORSHIP_ID} weekId={WEEK_ID} />
    </QueryClientProvider>
  );
}

async function submitUrl(url = 'https://example.com/work.pdf') {
  const user = userEvent.setup();
  await user.type(
    await screen.findByPlaceholderText('https://example.com/file.pdf'),
    url
  );
  await user.click(screen.getByRole('button', { name: /submit assignment/i }));
}

describe('AssignmentSubmission progress invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStudentTaskDetails.mockResolvedValue({
      taskId: TASK_ID,
      title: 'Task',
      description: 'Desc',
      attachmentUrl: null,
      uploadedAttachmentPath: null,
      submissionStatus: 'NOT_SUBMITTED',
    });
  });

  it('invalidates content, week and MyLearning after a successful submission', async () => {
    submitTask.mockResolvedValue({ submission: {}, message: 'Submitted' });
    const invalidateSpy = vi.fn();
    renderAssignment(invalidateSpy);

    await submitUrl();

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
    submitTask.mockRejectedValue(new Error('network down'));
    const invalidateSpy = vi.fn();
    renderAssignment(invalidateSpy);

    await submitUrl();

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalled();
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
