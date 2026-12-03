/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ProjectSubmissionsTable } from '../ProjectSubmissionsTable';

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
}));

const baseSubmission = {
  submissionId: '11111111-2222-3333-4444-555555555555',
  projectId: 1,
  studentId: 1,
  studentFullName: 'Student One',
  fileUrl: null,
  uploadedFilePath: '/uploads/submissions/private.pdf',
  submittedAt: '2026-01-01T10:00:00Z',
  isLate: false,
  status: 'SUBMITTED',
  rawScore: null,
  finalScore: null,
  feedback: null,
};

describe('ProjectSubmissionsTable', () => {
  it('opens private submission preview through FileViewer with authoritative submissionId', () => {
    render(
      <ProjectSubmissionsTable
        submissionsList={[baseSubmission as any]}
        stats={null}
        page={0}
        submissionsPage={{ totalPages: 1 }}
        onPageChange={() => undefined}
        onOpenGradeModal={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /view file/i }));

    expect(JSON.parse(screen.getByTestId('file-viewer').getAttribute('data-resource')!)).toEqual({
      kind: 'project-submission',
      submissionId: '11111111-2222-3333-4444-555555555555',
    });
  });

  it('does not render direct /uploads/submissions links for private files', () => {
    const { container } = render(
      <ProjectSubmissionsTable
        submissionsList={[baseSubmission as any]}
        stats={null}
        page={0}
        submissionsPage={{ totalPages: 1 }}
        onPageChange={() => undefined}
        onOpenGradeModal={() => undefined}
      />,
    );

    expect(container.querySelector('a[href*="/uploads/submissions/"]')).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
  });

  it('fails safely when submissionId is missing/invalid and does not fall back to private URL', () => {
    const { container } = render(
      <ProjectSubmissionsTable
        submissionsList={[{ ...baseSubmission, submissionId: '' } as any]}
        stats={null}
        page={0}
        submissionsPage={{ totalPages: 1 }}
        onPageChange={() => undefined}
        onOpenGradeModal={() => undefined}
      />,
    );

    expect(screen.queryByRole('button', { name: /view file/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
    expect(screen.queryByTestId('file-viewer')).toBeNull();
  });

  it('keeps grading action intact', () => {
    const onOpenGradeModal = vi.fn();
    render(
      <ProjectSubmissionsTable
        submissionsList={[baseSubmission as any]}
        stats={null}
        page={0}
        submissionsPage={{ totalPages: 1 }}
        onPageChange={() => undefined}
        onOpenGradeModal={onOpenGradeModal}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /grade/i }));
    expect(onOpenGradeModal).toHaveBeenCalledWith(expect.objectContaining({ submissionId: baseSubmission.submissionId }));
  });
});
