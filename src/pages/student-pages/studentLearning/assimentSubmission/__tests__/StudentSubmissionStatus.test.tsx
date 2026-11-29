/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import StudentSubmissionStatus from '../StudentSubmissionStatus';

describe('StudentSubmissionStatus', () => {
  it('renders the not-submitted state when there is no submission', () => {
    const taskDetails = {
      taskId: 41,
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

  it('shows a safe unavailable notice instead of a private FileViewer for a submitted file', () => {
    const taskDetails = {
      taskId: 41,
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

    expect(screen.getByText(/Submitted file preview is unavailable/i)).toBeInTheDocument();
  });
});
