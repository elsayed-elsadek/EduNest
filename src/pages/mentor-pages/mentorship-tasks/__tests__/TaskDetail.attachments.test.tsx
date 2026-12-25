/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const hookState = {
  taskAttachmentUrl: 'https://example.com/safe.pdf',
  uploadedAttachmentPath: null as string | null,
};

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ taskId: '42' }),
}));

vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('../../../../loadingApp/GlobalLoadingOverlay', () => ({
  default: () => null,
}));

vi.mock('../../../../hooks/useTaskDetail', () => ({
  useTaskDetail: () => ({
    stats: {
      taskTitle: 'Task',
      status: 'PUBLISHED',
      totalPoints: 10,
      totalStudents: 1,
      totalSubmissions: 1,
      pendingReview: 0,
      deadLine: null,
      createdAt: null,
      taskSubmissionResponsePageResponse: { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0 },
    },
    taskDescription: 'desc',
    taskAttachmentUrl: hookState.taskAttachmentUrl,
    uploadedAttachmentPath: hookState.uploadedAttachmentPath,
    loading: false,
    error: null,
    submissions: [],
    paginationMeta: { page: 0, size: 6, totalElements: 0, totalPages: 0 },
    maxPoints: 10,
    gradedCount: 1,
    searchQuery: '',
    setSearchQuery: vi.fn(),
    statusFilter: 'ALL',
    setStatusFilter: vi.fn(),
    STATUS_OPTIONS: [{ label: 'All', value: 'ALL' }],
    page: 0,
    setPage: vi.fn(),
    loadData: vi.fn(),
    handleGraded: vi.fn(),
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../../components/common/FileViewer', () => ({
  default: ({ resource, url }: any) =>
    resource ? (
      <div data-testid="resource-viewer" data-resource={JSON.stringify(resource)} />
    ) : (
      <div data-testid="external-viewer" data-url={url} />
    ),
}));

vi.mock('../components/GradeModal', () => ({ default: () => null }));
vi.mock('../components/EditTaskModal', () => ({ default: () => null }));

import TaskDetail from '../TaskDetail';

describe('TaskDetail attachments', () => {
  beforeEach(() => {
    hookState.taskAttachmentUrl = 'https://example.com/safe.pdf';
    hookState.uploadedAttachmentPath = null;
  });

  it('renders only absolute safe external attachment links', () => {
    render(<TaskDetail />);
    expect(screen.getByTestId('external-viewer')).toHaveAttribute('data-url', 'https://example.com/safe.pdf');
  });

  it('does not render relative or unsafe attachment links', () => {
    hookState.taskAttachmentUrl = '/uploads/task-attachment/private.pdf';
    render(<TaskDetail />);
    expect(screen.queryByTestId('external-viewer')).toBeNull();
  });

  it('renders the enrolled, submission, pending, and completed counters', () => {
    render(<TaskDetail />);

    expect(screen.getByText('Enrolled').parentElement).toHaveTextContent('1');
    expect(screen.getByText('Submissions').parentElement).toHaveTextContent('1');
    expect(screen.getByText('Pending').parentElement).toHaveTextContent('0');
    expect(screen.getByText('Completed').parentElement).toHaveTextContent('1');
  });
});
