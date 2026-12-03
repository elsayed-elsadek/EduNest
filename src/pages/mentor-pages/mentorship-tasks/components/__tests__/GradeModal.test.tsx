/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GradeModal from '../GradeModal';

const { gradeTaskSubmissionMock } = vi.hoisted(() => ({
  gradeTaskSubmissionMock: vi.fn(),
}));

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource, url }: any) => (
    <div
      data-testid="file-viewer"
      data-resource={resource ? JSON.stringify(resource) : undefined}
      data-url={url ?? undefined}
    />
  ),
}));

vi.mock('../../../../../services/mentorshipsContent/task', () => ({
  gradeTaskSubmission: (...args: unknown[]) => gradeTaskSubmissionMock(...args),
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

describe('GradeModal', () => {
  it('passes a task-submission resource built from submission.submissionId', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: null,
      uploadedFilePath: '/uploads/submission.pdf',
      status: 'SUBMITTED',
    } as any;

    render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'task-submission',
      submissionId: '11111111-2222-3333-4444-555555555555',
    });
  });

  it('does not expose a direct private uploads URL or bypass button', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: null,
      uploadedFilePath: '/uploads/submissions/private.pdf',
      status: 'SUBMITTED',
    } as any;

    const { container } = render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /open file/i })).toBeNull();
    expect(screen.queryByText('Student Submission File')).toBeNull();
    expect(screen.getByTestId('file-viewer')).toBeInTheDocument();
  });

  it('fails safely for invalid submissionId without falling back to a private URL', () => {
    const submission = {
      submissionId: '',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: null,
      uploadedFilePath: '/uploads/submission.pdf',
      status: 'SUBMITTED',
    } as any;

    const { container } = render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
    expect(JSON.parse(screen.getByTestId('file-viewer').getAttribute('data-resource')!)).toEqual({
      kind: 'task-submission',
      submissionId: '',
    });
  });

  it('does not render a FileViewer when there is no uploaded file and no external fileUrl', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: null,
      uploadedFilePath: null,
      status: 'SUBMITTED',
    } as any;

    render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(screen.queryByTestId('file-viewer')).toBeNull();
  });

  it('renders a safe absolute external fileUrl as an external link', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: 'https://example.com/submission.pdf',
      uploadedFilePath: null,
      status: 'SUBMITTED',
    } as any;

    render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    const link = screen.getByRole('link', { name: /view submitted link/i });
    expect(link).toHaveAttribute('href', 'https://example.com/submission.pdf');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.queryByTestId('file-viewer')).toBeNull();
  });

  it('does not convert relative or private fileUrl values into URLs', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: '/uploads/submissions/private.pdf',
      uploadedFilePath: null,
      status: 'SUBMITTED',
    } as any;

    const { container } = render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(screen.queryByRole('link', { name: /view submitted link/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
    expect(screen.queryByTestId('file-viewer')).toBeNull();
  });

  it('hides invalid or unsupported fileUrl schemes', () => {
    const { rerender } = render(
      <GradeModal
        submission={{
          submissionId: '11111111-2222-3333-4444-555555555555',
          taskId: 7,
          studentId: 1,
          studentFullName: 'Student',
          fileUrl: 'javascript:alert(1)',
          uploadedFilePath: null,
          status: 'SUBMITTED',
        } as any}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(screen.queryByRole('link', { name: /view submitted link/i })).toBeNull();

    rerender(
      <GradeModal
        submission={{
          submissionId: '11111111-2222-3333-4444-555555555555',
          taskId: 7,
          studentId: 1,
          studentFullName: 'Student',
          fileUrl: 'data:text/html,<script>alert(1)</script>',
          uploadedFilePath: null,
          status: 'SUBMITTED',
        } as any}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );
    expect(screen.queryByRole('link', { name: /view submitted link/i })).toBeNull();
  });

  it('prefers authenticated uploadedFilePath over external fileUrl', () => {
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: 'https://example.com/submission.pdf',
      uploadedFilePath: '/uploads/submissions/private.pdf',
      status: 'SUBMITTED',
    } as any;

    render(
      <GradeModal
        submission={submission}
        maxPoints={10}
        onClose={() => undefined}
        onGraded={() => undefined}
      />,
    );

    expect(screen.getByTestId('file-viewer')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /view submitted link/i })).toBeNull();
  });

  it('keeps grading action using the authoritative submissionId', async () => {
    gradeTaskSubmissionMock.mockResolvedValueOnce({});
    const onGraded = vi.fn();
    const submission = {
      submissionId: '11111111-2222-3333-4444-555555555555',
      taskId: 7,
      studentId: 1,
      studentFullName: 'Student',
      fileUrl: null,
      uploadedFilePath: '/uploads/submission.pdf',
      status: 'SUBMITTED',
      rawScore: null,
      feedback: '',
    } as any;

    render(<GradeModal submission={submission} maxPoints={10} onClose={() => undefined} onGraded={onGraded} />);

    fireEvent.change(screen.getByLabelText(/score/i), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: /submit grade/i }));

    await waitFor(() =>
      expect(gradeTaskSubmissionMock).toHaveBeenCalledWith(
        '11111111-2222-3333-4444-555555555555',
        { score: 8, feedback: undefined },
      ),
    );
    await waitFor(() => expect(onGraded).toHaveBeenCalled());
  });
});
