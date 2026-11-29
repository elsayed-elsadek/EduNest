/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GradeModal from '../GradeModal';

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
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

  it('does not render a FileViewer when there is no uploaded file', () => {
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
});
