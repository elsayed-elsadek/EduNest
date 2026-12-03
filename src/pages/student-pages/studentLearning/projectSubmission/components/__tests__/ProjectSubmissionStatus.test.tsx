/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProjectSubmissionStatus from '../ProjectSubmissionStatus';

vi.mock('../../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
}));

describe('ProjectSubmissionStatus', () => {
  it('passes a project-submission resource built from submissionId', () => {
    const projectDetails = {
      projectId: 7,
      submissionId: 99,
      submissionStatus: 'SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      uploadedFilePath: '/uploads/submission.pdf',
      fileUrl: null,
    } as any;

    render(<ProjectSubmissionStatus projectDetails={projectDetails} />);

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'project-submission',
      submissionId: 99,
    });
  });

  it('renders the not-submitted state when submissionId is null', () => {
    const projectDetails = {
      projectId: 7,
      submissionId: null,
      submissionStatus: 'SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      uploadedFilePath: '/uploads/submission.pdf',
      fileUrl: null,
    } as any;

    render(<ProjectSubmissionStatus projectDetails={projectDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText("You haven't submitted this project yet.")).toBeInTheDocument();
  });

  it('renders the not-submitted state when submissionStatus is NOT_SUBMITTED', () => {
    const projectDetails = {
      projectId: 7,
      submissionId: 99,
      submissionStatus: 'NOT_SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      uploadedFilePath: null,
      fileUrl: null,
    } as any;

    render(<ProjectSubmissionStatus projectDetails={projectDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText("You haven't submitted this project yet.")).toBeInTheDocument();
  });

  it('renders a safe absolute external fileUrl as a link', () => {
    const projectDetails = {
      projectId: 7,
      submissionId: 99,
      submissionStatus: 'SUBMITTED',
      score: null,
      totalPoints: 10,
      feedback: null,
      mentorPhoto: null,
      mentorName: null,
      uploadedFilePath: null,
      fileUrl: 'https://example.com/project-link',
    } as any;

    render(<ProjectSubmissionStatus projectDetails={projectDetails} />);
    expect(screen.getByRole('link', { name: /view project link/i })).toHaveAttribute(
      'href',
      'https://example.com/project-link',
    );
  });

  it('does not render relative or unsafe fileUrl values as links', () => {
    const { container, rerender } = render(
      <ProjectSubmissionStatus
        projectDetails={{
          projectId: 7,
          submissionId: 99,
          submissionStatus: 'SUBMITTED',
          score: null,
          totalPoints: 10,
          feedback: null,
          mentorPhoto: null,
          mentorName: null,
          uploadedFilePath: null,
          fileUrl: '/uploads/submissions/private.pdf',
        } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view project link/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();

    rerender(
      <ProjectSubmissionStatus
        projectDetails={{
          projectId: 7,
          submissionId: 99,
          submissionStatus: 'SUBMITTED',
          score: null,
          totalPoints: 10,
          feedback: null,
          mentorPhoto: null,
          mentorName: null,
          uploadedFilePath: null,
          fileUrl: 'javascript:alert(1)',
        } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view project link/i })).toBeNull();
  });
});
