/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AssimentDetailsPanel from '../AssimentDetailsPanel';

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
}));

describe('AssimentDetailsPanel', () => {
  it('passes a task-attachment resource built from taskId', () => {
    const taskDetails = {
      taskId: 41,
      uploadedAttachmentPath: '/uploads/assignment.pdf',
      attachmentUrl: null,
    } as any;

    render(<AssimentDetailsPanel taskDetails={taskDetails} />);

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'task-attachment',
      taskId: 41,
    });
  });

  it('preserves the empty state when there is no attachment', () => {
    const taskDetails = {
      taskId: 41,
      uploadedAttachmentPath: null,
      attachmentUrl: null,
    } as any;

    render(<AssimentDetailsPanel taskDetails={taskDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText('No resources provided.')).toBeInTheDocument();
  });

  it('does not render a FileViewer when taskId is invalid', () => {
    const taskDetails = {
      taskId: NaN,
      uploadedAttachmentPath: '/uploads/assignment.pdf',
      attachmentUrl: null,
    } as any;

    render(<AssimentDetailsPanel taskDetails={taskDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText('This file is not available in the viewer yet.')).toBeInTheDocument();
  });

  it('renders attachmentUrl only when it is an absolute safe external http/https URL', () => {
    const taskDetails = {
      taskId: 41,
      uploadedAttachmentPath: null,
      attachmentUrl: 'https://example.com/resource.pdf',
    } as any;

    render(<AssimentDetailsPanel taskDetails={taskDetails} />);
    expect(screen.getByRole('link', { name: /view link/i })).toHaveAttribute(
      'href',
      'https://example.com/resource.pdf',
    );
  });

  it('hides relative or unsafe attachmentUrl values', () => {
    const { container, rerender } = render(
      <AssimentDetailsPanel
        taskDetails={{ taskId: 41, uploadedAttachmentPath: null, attachmentUrl: '/uploads/file.pdf' } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view link/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();

    rerender(
      <AssimentDetailsPanel
        taskDetails={{ taskId: 41, uploadedAttachmentPath: null, attachmentUrl: 'data:text/html,bad' } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view link/i })).toBeNull();
  });
});
