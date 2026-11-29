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
});
