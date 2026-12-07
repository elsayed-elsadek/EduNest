import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getProjectDashboard = vi.fn();

vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div data-testid="dash-layout">{children}</div>,
}));

vi.mock('../../../../loadingApp/GlobalLoadingOverlay', () => ({
  default: () => <div data-testid="loading" />,
}));

vi.mock('../../../../services/projectService', () => ({
  getProjectDashboard: (...args: unknown[]) => getProjectDashboard(...args),
}));

import MentorshipProjects from '../MentorshipProjects';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/mentor/mentorships/cf4d06ca-bc03-460e-b81d-7134cdb9cf43/projects']}>
      <Routes>
        <Route path="/mentor/mentorships/:id/projects" element={<MentorshipProjects />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('MentorshipProjects error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dashboard data on success (request params preserved)', async () => {
    getProjectDashboard.mockResolvedValue({
      fullDashboard: {
        projectDashboardDTO: { totalProjects: 2, publishedCount: 1, draftCount: 1, averageScore: 80 },
        projectResponsePageResponse: { content: [], page: 0, size: 1000, totalElements: 0, totalPages: 0 },
      },
    });

    renderPage();

    await waitFor(() => expect(getProjectDashboard).toHaveBeenCalledTimes(1));
    expect(getProjectDashboard).toHaveBeenCalledWith('cf4d06ca-bc03-460e-b81d-7134cdb9cf43', { page: 0, size: 1000 });
    expect(screen.getByText('Projects')).toBeInTheDocument();
    expect(screen.getByText('No projects found.')).toBeInTheDocument();
  });

  it('shows sanitized message for backend 500 and hides raw Axios text', async () => {
    getProjectDashboard.mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 500',
      response: {
        status: 500,
        data: {
          status: 500,
          errorCode: 'ERR_INTERNAL_SYSTEM',
          message: 'An unexpected system error occurred. Please try again.',
        },
      },
    });

    renderPage();

    await waitFor(() => expect(screen.getByText('An unexpected system error occurred. Please try again.')).toBeInTheDocument());
    expect(screen.queryByText('Request failed with status code 500')).not.toBeInTheDocument();
  });

  it('shows sanitized message for network errors without raw Axios internals', async () => {
    const err = Object.assign(new Error('Network Error'), {
      isAxiosError: true,
      code: 'ERR_NETWORK',
      response: undefined,
    });
    getProjectDashboard.mockRejectedValue(err);

    renderPage();

    await waitFor(() => expect(screen.getByText('Network error. Please check your connection and try again.')).toBeInTheDocument());
    expect(screen.queryByText('Network Error')).not.toBeInTheDocument();
  });
});
