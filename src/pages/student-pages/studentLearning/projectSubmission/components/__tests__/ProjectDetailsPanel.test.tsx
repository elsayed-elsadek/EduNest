/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProjectDetailsPanel from '../ProjectDetailsPanel';

vi.mock('../../../../../../components/common/FileViewer', () => ({
  default: ({ resource }: any) => (
    <div data-testid="file-viewer" data-resource={JSON.stringify(resource)} />
  ),
}));

describe('ProjectDetailsPanel', () => {
  it('passes a project-attachment resource built from projectId', () => {
    const projectDetails = {
      projectId: 7,
      attachmentPath: '/uploads/project.pdf',
      descriptionUrl: null,
    } as any;

    render(<ProjectDetailsPanel projectDetails={projectDetails} />);

    const viewer = screen.getByTestId('file-viewer');
    expect(JSON.parse(viewer.getAttribute('data-resource')!)).toEqual({
      kind: 'project-attachment',
      projectId: 7,
    });
  });

  it('preserves the empty state when there is no attachment', () => {
    const projectDetails = {
      projectId: 7,
      attachmentPath: null,
      descriptionUrl: null,
    } as any;

    render(<ProjectDetailsPanel projectDetails={projectDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText('No resources provided.')).toBeInTheDocument();
  });

  it('does not render a FileViewer when projectId is invalid', () => {
    const projectDetails = {
      projectId: NaN,
      attachmentPath: '/uploads/project.pdf',
      descriptionUrl: null,
    } as any;

    render(<ProjectDetailsPanel projectDetails={projectDetails} />);

    expect(screen.queryByTestId('file-viewer')).toBeNull();
    expect(screen.getByText('This file is not available in the viewer yet.')).toBeInTheDocument();
  });

  it('renders descriptionUrl only when it is an absolute safe external http/https URL', () => {
    const projectDetails = {
      projectId: 7,
      attachmentPath: null,
      descriptionUrl: 'https://example.com/brief.pdf',
    } as any;

    render(<ProjectDetailsPanel projectDetails={projectDetails} />);
    const link = screen.getByRole('link', { name: /view link/i });
    expect(link).toHaveAttribute('href', 'https://example.com/brief.pdf');
  });

  it('does not convert relative or unsafe descriptionUrl values into links', () => {
    const { container, rerender } = render(
      <ProjectDetailsPanel
        projectDetails={{ projectId: 7, attachmentPath: null, descriptionUrl: '/uploads/project.pdf' } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view link/i })).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();

    rerender(
      <ProjectDetailsPanel
        projectDetails={{ projectId: 7, attachmentPath: null, descriptionUrl: 'javascript:alert(1)' } as any}
      />,
    );
    expect(screen.queryByRole('link', { name: /view link/i })).toBeNull();
  });
});
