/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AssignmentSubmission from '../AssignmentSubmission';

const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock('react-hot-toast', () => ({
  default: {
    error: (...args: any[]) => toastError(...args),
    success: (...args: any[]) => toastSuccess(...args),
  },
}));

const getStudentTaskDetails = vi.fn();
const submitTask = vi.fn();
vi.mock('../../../../../services/student-roleService/submitTask', () => ({
  getStudentTaskDetails: (...args: any[]) => getStudentTaskDetails(...args),
  submitTask: (...args: any[]) => submitTask(...args),
}));

vi.mock('../../../../../utils/logger', () => ({ default: { error: vi.fn() } }));

describe('AssignmentSubmission upload validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStudentTaskDetails.mockResolvedValue({
      taskId: 1,
      title: 'Task',
      description: 'Desc',
      attachmentUrl: null,
      uploadedAttachmentPath: null,
      submissionStatus: 'NOT_SUBMITTED',
    });
  });

  it('rejects invalid document and does not call submit API', async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AssignmentSubmission taskId={'1'} />
      </QueryClientProvider>
    );
    await screen.findByRole('heading', { name: /submit assignment/i });

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['x'], 'malware.exe', { type: 'application/x-msdownload' });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(toastError).toHaveBeenCalled();
    expect(submitTask).not.toHaveBeenCalled();
  });

  it('accepts valid document selection', async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AssignmentSubmission taskId={'1'} />
      </QueryClientProvider>
    );
    await screen.findByRole('heading', { name: /submit assignment/i });

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const goodFile = new File(['pdf'], 'work.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [goodFile] } });

    await waitFor(() => {
      expect(toastError).not.toHaveBeenCalled();
    });
  });
});