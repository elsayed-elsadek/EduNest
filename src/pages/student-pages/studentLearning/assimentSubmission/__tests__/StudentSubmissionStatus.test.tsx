/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import StudentSubmissionStatus from '../StudentSubmissionStatus';

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
}));

describe('StudentSubmissionStatus', () => {
  it('renders the not-submitted state when there is no submission', () => {
    const taskDetails = {
      taskId: 41,
      submissionId: null,
      submissionStatus: 'NOT_SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      submissionUrl: null,
      uploadedSubmissionPath: null,
    } as any;

    render(<StudentSubmissionStatus taskDetails={taskDetails} />);

    expect(screen.getByText("You haven't submitted this assignment yet.")).toBeInTheDocument();
  });

  it('renders a task-submission FileViewer when a submissionId is available', () => {
    const taskDetails = {
      taskId: 41,
      submissionId: '11111111-2222-3333-4444-555555555555',
      submissionStatus: 'SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      submissionUrl: null,
      uploadedSubmissionPath: '/uploads/submission.pdf',
    } as any;

    render(<StudentSubmissionStatus taskDetails={taskDetails} />);

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'task-submission',
      submissionId: '11111111-2222-3333-4444-555555555555',
    });
  });

  it('renders a safe absolute external submissionUrl as a link', () => {
    const taskDetails = {
      taskId: 41,
      submissionId: '11111111-2222-3333-4444-555555555555',
      submissionStatus: 'SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      submissionUrl: 'https://example.com/my-work',
      uploadedSubmissionPath: null,
    } as any;

    render(<StudentSubmissionStatus taskDetails={taskDetails} />);
    expect(screen.getByRole('link', { name: /view submission/i })).toHaveAttribute(
      'href',
      'https://example.com/my-work',
    );
  });

  it('does not render relative or unsafe submissionUrl values as links', () => {
    const { container, rerender } = render(
      <StudentSubmissionStatus
        taskDetails={{
          taskId: 41,
          submissionId: '11111111-2222-3333-4444-555555555555',
          submissionStatus: 'SUBMITTED',
          score: null,
          totalPoints: 10,
          feedback: null,
          mentorPhoto: null,
          mentorName: null,
          submissionUrl: '/uploads/submissions/private.pdf',
          uploadedSubmissionPath: null,
        } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view submission/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();

    rerender(
      <StudentSubmissionStatus
        taskDetails={{
          taskId: 41,
          submissionId: '11111111-2222-3333-4444-555555555555',
          submissionStatus: 'SUBMITTED',
          score: null,
          totalPoints: 10,
          feedback: null,
          mentorPhoto: null,
          mentorName: null,
          submissionUrl: 'data:text/html,bad',
          uploadedSubmissionPath: null,
        } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view submission/i })).toBeNull();
  });
});
