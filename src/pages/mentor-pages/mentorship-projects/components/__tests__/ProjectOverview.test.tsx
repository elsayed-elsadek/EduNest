/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProjectOverview } from '../ProjectOverview';

vi.mock('../../../../../components/common/FileViewer', () => ({
  default: ({ resource, url }: any) =>
    resource ? (
      <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
    ) : (
      <div data-testid="external-viewer" data-url={url} />
    ),
}));

describe('ProjectOverview', () => {
  it('passes a project-attachment resource when projectId is provided', () => {
    const stats = {
      attachmentUrl: null,
      uploadedAttachmentPath: '/uploads/project.pdf',
    } as any;

    render(<ProjectOverview stats={stats} projectId={7} />);

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'project-attachment',
      projectId: 7,
    });
  });

  it('does not render a FileViewer when projectId is invalid', () => {
    const stats = {
      attachmentUrl: null,
      uploadedAttachmentPath: '/uploads/project.pdf',
    } as any;

    render(<ProjectOverview stats={stats} projectId={NaN} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText('This file is not available in the viewer yet.')).toBeInTheDocument();
  });

  it('preserves external attachment links separately', () => {
    const stats = {
      attachmentUrl: 'https://example.com/guide.pdf',
      uploadedAttachmentPath: null,
    } as any;

    render(<ProjectOverview stats={stats} projectId={7} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByTestId('external-viewer')).toBeInTheDocument();
  });

  it('does not render relative or unsafe attachmentUrl values as external links', () => {
    const { rerender } = render(
      <ProjectOverview stats={{ attachmentUrl: '/uploads/guide.pdf', uploadedAttachmentPath: null } as any} projectId={7} />,
    );
    expect(screen.queryByTestId('external-viewer')).toBeNull();

    rerender(
      <ProjectOverview stats={{ attachmentUrl: 'javascript:alert(1)', uploadedAttachmentPath: null } as any} projectId={7} />,
    );
    expect(screen.queryByTestId('external-viewer')).toBeNull();
  });
});
