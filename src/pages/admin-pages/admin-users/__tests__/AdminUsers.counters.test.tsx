import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UserSummaryData } from '../../../../types/admin-role-types/admin-dash.types';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../../../services/api', () => ({ default: { get: getMock } }));

vi.mock('recharts', () => ({
  BarChart: () => null,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  ResponsiveContainer: () => null,
  Cell: () => null,
}));

vi.mock('../components/SendNotificationModal', () => ({ default: () => null }));
vi.mock('../components/SendEmailModal', () => ({ default: () => null }));
vi.mock('../components/AssignBadgeModal', () => ({ default: () => null }));
vi.mock('../components/UserBadgesModal', () => ({ default: () => null }));
vi.mock('../components/CreateBadgeModal', () => ({ default: () => null }));
vi.mock('../components/DeleteBadgeModal', () => ({ default: () => null }));

import AdminUsers from '../AdminUsers';

const ROLES: Array<'MENTOR' | 'STUDENT'> = [
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
  'MENTOR',
  'STUDENT',
];

const allUsers: UserSummaryData[] = ROLES.map((roleName, index) => ({
  id: `user-${index}`,
  enabled: index !== 1 && index !== 16,
  roleName,
  email: `user${index}@example.com`,
  firstName: `User${index}`,
  lastName: 'Test',
  profileImageUrl: null,
}));

const MAIN_URL = 'api/v1/admin/users/dashboard-summary';
const MENTOR_URL = 'api/v1/admin/users/role/MENTOR';
const STUDENT_URL = 'api/v1/admin/users/role/STUDENT';

type GetConfig = { params?: Record<string, number | string> };

type MockApiOptions = {
  users?: UserSummaryData[];
  totalUsers?: number;
  totalMentors?: number;
  totalStudents?: number;
  mentorResponse?: () => Promise<unknown>;
  studentResponse?: () => Promise<unknown>;
  mainResponse?: (page: number) => Promise<unknown> | undefined;
};

function dashboardResponse(
  users: UserSummaryData[],
  page: number,
  size: number,
  totalUsers: number,
) {
  return {
    data: {
      apiResponse: {
        dashboardSummary: {
          monthlyUsers: [],
          allUsersPaginated: {
            content: users.slice(page * size, page * size + size),
            page,
            size,
            totalElements: totalUsers,
            totalPages: Math.ceil(totalUsers / size),
          },
        },
        message: 'Admin dashboard summary retrieved successfully',
      },
    },
  };
}

function roleResponse(roleName: string, totalElements: number) {
  return {
    data: {
      apiResponse: {
        users: {
          content: [{ id: `one-${roleName}` }],
          page: 0,
          size: 1,
          totalElements,
          totalPages: totalElements,
        },
        message: `Role ${roleName} users retrieved successfully`,
      },
    },
  };
}

function mockApi(options: MockApiOptions = {}) {
  const users = options.users ?? allUsers;
  const totalUsers = options.totalUsers ?? users.length;

  getMock.mockImplementation((url: string, config?: GetConfig) => {
    if (url === MAIN_URL) {
      const page = Number(config?.params?.page ?? 0);
      const size = Number(config?.params?.size ?? 4);

      const pendingMain = options.mainResponse?.(page);
      if (pendingMain) {
        return pendingMain;
      }

      return Promise.resolve(dashboardResponse(users, page, size, totalUsers));
    }

    if (url === MENTOR_URL) {
      return options.mentorResponse
        ? options.mentorResponse()
        : Promise.resolve(roleResponse('MENTOR', options.totalMentors ?? 9));
    }

    if (url === STUDENT_URL) {
      return options.studentResponse
        ? options.studentResponse()
        : Promise.resolve(roleResponse('STUDENT', options.totalStudents ?? 8));
    }

    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        placeholderData: (previousData: unknown) => previousData,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AdminUsers />
    </QueryClientProvider>,
  );
}

function callsFor(url: string) {
  return getMock.mock.calls.filter(([calledUrl]) => calledUrl === url);
}

function roleCallCount() {
  return getMock.mock.calls.filter(([url]) =>
    String(url).includes('api/v1/admin/users/role/'),
  ).length;
}

function getPaginationButtons() {
  const showing = screen.getByText(/Showing .* users/);
  const pagination = showing.parentElement;
  if (!pagination) {
    throw new Error('Pagination container not found');
  }
  const buttons = within(pagination).getAllByRole('button');
  return { previous: buttons[0], next: buttons[1] };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const originalInnerWidth = window.innerWidth;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
}

function selectedHeadings(name: string) {
  return screen.queryAllByRole('heading', { level: 2, name });
}

describe('AdminUsers global counters', { timeout: 30000 }, () => {
  beforeEach(() => {
    getMock.mockReset();
    mockApi();
  });

  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  it('shows global counters on every page and does not repeat role requests during pagination', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Mentors (9)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Students (8)' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);

    expect(getMock).toHaveBeenCalledWith(MENTOR_URL, {
      params: { page: 0, size: 1 },
    });
    expect(getMock).toHaveBeenCalledWith(STUDENT_URL, {
      params: { page: 0, size: 1 },
    });
    expect(callsFor(MENTOR_URL)).toHaveLength(1);
    expect(callsFor(STUDENT_URL)).toHaveLength(1);

    for (let nextPage = 1; nextPage <= 4; nextPage += 1) {
      const { next } = getPaginationButtons();
      await user.click(next);

      const start = nextPage * 4 + 1;
      const end = Math.min((nextPage + 1) * 4, 17);
      await screen.findByText(
        new RegExp(`Showing ${start}-${end} of 17 users`),
      );

      expect(
        screen.getByRole('button', { name: 'All Users (17)' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Mentors (9)' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Students (8)' }),
      ).toBeInTheDocument();
    }

    expect(screen.getAllByText('User16 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(getPaginationButtons().next).toBeDisabled();
    expect(callsFor(MENTOR_URL)).toHaveLength(1);
    expect(callsFor(STUDENT_URL)).toHaveLength(1);
    expect(getMock).toHaveBeenCalledWith(MAIN_URL, {
      params: { months: 6, page: 4, size: 4 },
    });
  });

  it('resets pagination to page 0 when the main tab or dropdown filters change', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (17)' });
    await screen.findAllByText('User0 Test');

    const goToLastPage = async () => {
      for (let nextPage = 1; nextPage <= 4; nextPage += 1) {
        await user.click(getPaginationButtons().next);
        const start = nextPage * 4 + 1;
        const end = Math.min((nextPage + 1) * 4, 17);
        await screen.findByText(
          new RegExp(`Showing ${start}-${end} of 17 users`),
        );
      }
      expect(screen.getByText(/Showing 17-17 of 17 users/)).toBeInTheDocument();
    };

    // The last page only contains User16 (a student), so filtering by mentors
    // must reset to page 0 instead of showing an empty table.
    await goToLastPage();
    await user.click(screen.getByRole('button', { name: 'Mentors (9)' }));

    await screen.findByText(/Showing 1-4 of 17 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User16 Test')).not.toBeInTheDocument();

    // The role dropdown also resets pagination.
    await goToLastPage();
    const roleSelect = screen.getByDisplayValue('All Roles');
    await user.selectOptions(roleSelect, 'MENTOR');

    await screen.findByText(/Showing 1-4 of 17 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User16 Test')).not.toBeInTheDocument();

    // The status dropdown also resets pagination.
    await user.selectOptions(roleSelect, 'All');
    await user.click(screen.getByRole('button', { name: 'All Users (17)' }));
    await goToLastPage();
    await user.selectOptions(screen.getByDisplayValue('Any Status'), 'Inactive');

    await screen.findByText(/Showing 1-4 of 17 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User16 Test')).not.toBeInTheDocument();
  });

  it('keeps the selected user in sync with the current page on desktop', async () => {
    setViewportWidth(1400);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User0 Test');
    await waitFor(() => {
      expect(selectedHeadings('User0 Test').length).toBeGreaterThan(0);
    });

    await user.click(getPaginationButtons().next);
    await screen.findAllByText('User4 Test');

    await waitFor(() => {
      expect(selectedHeadings('User4 Test').length).toBeGreaterThan(0);
    });
    expect(selectedHeadings('User0 Test')).toHaveLength(0);

    await user.click(getPaginationButtons().next);
    await screen.findAllByText('User8 Test');

    await waitFor(() => {
      expect(selectedHeadings('User8 Test').length).toBeGreaterThan(0);
    });
    expect(selectedHeadings('User4 Test')).toHaveLength(0);
  });

  it('clears a stale mobile selection when the current page changes', async () => {
    setViewportWidth(1000);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User1 Test');
    expect(selectedHeadings('User1 Test')).toHaveLength(0);

    await user.click(screen.getAllByText('User1 Test')[0]);
    await waitFor(() => {
      expect(selectedHeadings('User1 Test').length).toBeGreaterThan(0);
    });

    await user.click(getPaginationButtons().next);
    await screen.findAllByText('User4 Test');

    await waitFor(() => {
      expect(selectedHeadings('User1 Test')).toHaveLength(0);
    });
    expect(selectedHeadings('User4 Test')).toHaveLength(0);
  });

  it('disables the pager and keeps the range visible while a page request is pending', async () => {
    const pendingPage = deferred<unknown>();
    mockApi({
      mainResponse: (requestedPage) =>
        requestedPage === 1 ? pendingPage.promise : undefined,
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User0 Test');
    expect(getPaginationButtons().next).toBeEnabled();

    await user.click(getPaginationButtons().next);

    await waitFor(() => {
      expect(getPaginationButtons().next).toBeDisabled();
      expect(getPaginationButtons().previous).toBeDisabled();
    });
    expect(screen.getByText(/Showing 5-8 of 17 users/)).toBeInTheDocument();

    await act(async () => {
      pendingPage.resolve(dashboardResponse(allUsers, 1, 4, 17));
    });

    await screen.findAllByText('User4 Test');
    await waitFor(() => {
      expect(getPaginationButtons().next).toBeEnabled();
    });
  });

  it('keeps role requests and global counters unchanged for tabs, filters, and months changes', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'Mentors (9)' });
    await screen.findByRole('button', { name: 'Students (8)' });
    expect(roleCallCount()).toBe(2);
    const initialCalls = getMock.mock.calls.length;

    const bannedButton = screen.getByRole('button', { name: 'Banned' });
    expect(bannedButton).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Banned \(/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mentors (9)' }));
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Students (8)' }));
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.click(bannedButton);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All Users (17)' }));
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);

    const roleSelect = screen.getByDisplayValue('All Roles');
    await user.selectOptions(roleSelect, 'MENTOR');
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.selectOptions(roleSelect, 'All');
    const statusSelect = screen.getByDisplayValue('Any Status');
    await user.selectOptions(statusSelect, 'Inactive');
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.selectOptions(statusSelect, 'Active');
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.selectOptions(statusSelect, 'Any');
    expect(getMock).toHaveBeenCalledTimes(initialCalls);
    expect(roleCallCount()).toBe(2);

    const monthsSelect = screen.getByDisplayValue('Last 6 Months');
    await user.selectOptions(monthsSelect, '3');

    await waitFor(() => {
      expect(getMock).toHaveBeenCalledWith(MAIN_URL, {
        params: { months: 3, page: 0, size: 4 },
      });
    });
    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mentors (9)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Students (8)' }),
    ).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledTimes(initialCalls + 1);
    expect(roleCallCount()).toBe(2);
  });

  it('shows loading placeholders for role counters without blocking the page', async () => {
    const mentor = deferred<unknown>();
    const student = deferred<unknown>();
    mockApi({
      mentorResponse: () => mentor.promise,
      studentResponse: () => student.promise,
    });
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mentors (…)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Students (…)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Banned' })).toBeInTheDocument();
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);

    await act(async () => {
      mentor.resolve(roleResponse('MENTOR', 9));
    });

    expect(
      await screen.findByRole('button', { name: 'Mentors (9)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Students (…)' }),
    ).toBeInTheDocument();

    await act(async () => {
      student.resolve(roleResponse('STUDENT', 8));
    });

    expect(
      await screen.findByRole('button', { name: 'Students (8)' }),
    ).toBeInTheDocument();
  });

  it('shows an unavailable marker for a failed mentor count while student count still works', async () => {
    mockApi({
      mentorResponse: () => Promise.reject(new Error('mentor request failed')),
    });
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Mentors (—)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Students (8)' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mentors (0)' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
  });

  it('shows an unavailable marker for a failed student count while mentor count still works', async () => {
    mockApi({
      studentResponse: () => Promise.reject(new Error('student request failed')),
    });
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Mentors (9)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Students (—)' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Students (0)' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
  });

  it('treats malformed role responses as unavailable instead of zero', async () => {
    mockApi({
      mentorResponse: () =>
        Promise.resolve({
          data: {
            apiResponse: {
              users: { content: [], page: 0, size: 1, totalPages: 0 },
            },
          },
        }),
      studentResponse: () =>
        Promise.resolve({
          data: {
            apiResponse: {
              users: { content: [], totalElements: '8' },
            },
          },
        }),
    });
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (17)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Mentors (—)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Students (—)' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mentors (0)' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Students (0)' }),
    ).not.toBeInTheDocument();
  });

  it('shows zeros for empty populations and never renders a numeric Banned counter', async () => {
    mockApi({
      users: [],
      totalUsers: 0,
      totalMentors: 0,
      totalStudents: 0,
    });
    renderPage();

    expect(
      await screen.findByRole('button', { name: 'All Users (0)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Mentors (0)' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Students (0)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Banned' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Banned \(/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('No users found matching the selected filters.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Showing 0-0 of 0 users/),
    ).toBeInTheDocument();
  });
});
