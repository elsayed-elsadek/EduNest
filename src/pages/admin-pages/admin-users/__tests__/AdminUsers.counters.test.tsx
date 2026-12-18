import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
};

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
      const content = users.slice(page * size, page * size + size);

      return Promise.resolve({
        data: {
          apiResponse: {
            dashboardSummary: {
              monthlyUsers: [],
              allUsersPaginated: {
                content,
                page,
                size,
                totalElements: totalUsers,
                totalPages: Math.ceil(totalUsers / size),
              },
            },
            message: 'Admin dashboard summary retrieved successfully',
          },
        },
      });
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
    defaultOptions: { queries: { retry: false } },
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

describe('AdminUsers global counters', { timeout: 30000 }, () => {
  beforeEach(() => {
    getMock.mockReset();
    mockApi();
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
