/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectSubmission from '../ProjectSubmission';
import { mentorshipDetailsKeys } from '../../../../../services/student-roleService/mentorshipDetails.api';
import { LEARNING_KEYS } from '../../../../../hooks/student-roleHooks/Usemylearning';

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';
const WEEK_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));

const getStudentProjectDetails = vi.fn();
const submitProject = vi.fn();
vi.mock('../../../../../services/student-roleService/submitProject', () => ({
  getStudentProjectDetails: (...args: any[]) => getStudentProjectDetails(...args),
  submitProject: (...args: any[]) => submitProject(...args),
}));

vi.mock('../../../../../utils/logger', () => ({ default: { error: vi.fn() } }));

function renderProject(invalidateSpy: (args: unknown) => void) {
  const queryClient = new QueryClient();
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(async (args) => {
    invalidateSpy(args);
    return undefined;
  });

  render(
    <QueryClientProvider client={queryClient}>
      <ProjectSubmission projectId={PROJECT_ID} mentorshipId={MENTORSHIP_ID} weekId={WEEK_ID} />
    </QueryClientProvider>
  );
}

async function submitUrl(url = 'https://example.com/project.pdf') {
  const user = userEvent.setup();
  await user.type(
    await screen.findByPlaceholderText(/github\.com\/project/),
    url
  );
  await user.click(screen.getByRole('button', { name: /submit project/i }));
}

describe('ProjectSubmission progress invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStudentProjectDetails.mockResolvedValue({
      projectId: PROJECT_ID,
      title: 'Project',
      description: 'Desc',
      attachmentUrl: null,
      uploadedAttachmentPath: null,
      submissionStatus: 'NOT_SUBMITTED',
      submissionId: null,
    });
  });

  it('invalidates content, week and MyLearning after a successful submission', async () => {
    submitProject.mockResolvedValue({ submission: {}, message: 'Submitted' });
    const invalidateSpy = vi.fn();
    renderProject(invalidateSpy);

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
    submitProject.mockRejectedValue(new Error('network down'));
    const invalidateSpy = vi.fn();
    renderProject(invalidateSpy);

    await submitUrl();

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalled();
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
