import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMentorStudentsMock, extractStudentsDataMock } = vi.hoisted(() => ({
  getMentorStudentsMock: vi.fn(),
  extractStudentsDataMock: vi.fn(),
}));

vi.mock('../../../../store/authStore', () => {
  const state = { token: 'test-token', isHydrated: true };
  const useAuthStore = Object.assign(
    (selector: (value: typeof state) => unknown) => selector(state),
    { getState: () => state },
  );
  return { useAuthStore };
});

vi.mock('../../../../services/Studentsservice', () => ({
  getMentorStudents: getMentorStudentsMock,
  extractStudentsData: extractStudentsDataMock,
}));

vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../../../../components/mentor-components/studentslist-com/StudentSearch/StudentSearch', () => ({
  default: () => null,
}));

vi.mock('../../../../components/mentor-components/studentslist-com/StudentsTable/StudentsTable', () => ({
  default: () => null,
}));

vi.mock('../../../../components/common/Pagination/Pagination', () => ({
  default: () => null,
}));

import StudentsList from '../StudentsList';

describe('StudentsList error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    extractStudentsDataMock.mockReturnValue({
      content: [],
      page: 0,
      size: 5,
      totalElements: 0,
      totalPages: 0,
    });
  });

  it('shows the normalized backend message for a 500 instead of raw error details', async () => {
    const backendMessage = 'An unexpected system error occurred. Please try again.';
    getMentorStudentsMock.mockRejectedValue({
      response: {
        status: 500,
        data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: backendMessage },
      },
    });

    render(
      <MemoryRouter>
        <StudentsList />
      </MemoryRouter>
    );

    expect(await screen.findByText(backendMessage)).toBeInTheDocument();
    expect(screen.queryByText('No students yet.')).not.toBeInTheDocument();
    expect(screen.queryByText(/ERR_INTERNAL_SYSTEM|status code/i)).not.toBeInTheDocument();
  });
});
