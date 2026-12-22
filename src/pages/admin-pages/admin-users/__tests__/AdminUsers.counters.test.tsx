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

vi.mock('../components/SendNotificationModal', () => ({
  default: ({ isOpen, userId }: { isOpen: boolean; userId: string }) =>
    isOpen ? <div role="dialog">notification-modal {userId}</div> : null,
}));
vi.mock('../components/SendEmailModal', () => ({
  default: ({ isOpen, userId }: { isOpen: boolean; userId: string }) =>
    isOpen ? <div role="dialog">email-modal {userId}</div> : null,
}));
vi.mock('../components/AssignBadgeModal', () => ({
  default: ({ isOpen, userId }: { isOpen: boolean; userId: string }) =>
    isOpen ? <div role="dialog">assign-badge-modal {userId}</div> : null,
}));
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

function makeUsers(
  roles: Array<'MENTOR' | 'STUDENT'>,
  disabledIndexes: number[] = [],
): UserSummaryData[] {
  const disabled = new Set(disabledIndexes);
  return roles.map((roleName, index) => ({
    id: `user-${index}`,
    enabled: !disabled.has(index),
    roleName,
    email: `user${index}@example.com`,
    firstName: `User${index}`,
    lastName: 'Test',
    profileImageUrl: null,
  }));
}

const MAIN_URL = 'api/v1/admin/users/dashboard-summary';
const MENTOR_URL = 'api/v1/admin/users/role/MENTOR';
const STUDENT_URL = 'api/v1/admin/users/role/STUDENT';

type GetConfig = { params?: Record<string, number | string> };

type RoleName = 'MENTOR' | 'STUDENT';

type MockApiOptions = {
  users?: UserSummaryData[];
  totalUsers?: number;
  mentorResponse?: () => Promise<unknown>;
  studentResponse?: () => Promise<unknown>;
  roleListResponse?: (
    roleName: RoleName,
    page: number,
    size: number,
    roleUsers: UserSummaryData[],
  ) => Promise<unknown> | undefined;
  mainResponse?: (page: number, size: number) => Promise<unknown> | undefined;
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

function roleResponse(
  roleName: string,
  totalElements: number,
  content: unknown[] = [],
  page = 0,
  size = 1,
  totalPages = Math.ceil(totalElements / size),
) {
  return {
    data: {
      apiResponse: {
        users: {
          content,
          page,
          size,
          totalElements,
          totalPages,
        },
        message: `Role ${roleName} users retrieved successfully`,
      },
    },
  };
}

function rolePageResponse(
  roleName: RoleName,
  users: UserSummaryData[],
  page: number,
  size: number,
  totalElements: number,
) {
  return roleResponse(
    roleName,
    totalElements,
    users.slice(page * size, page * size + size),
    page,
    size,
  );
}

function mockApi(options: MockApiOptions = {}) {
  const users = options.users ?? allUsers;
  const totalUsers = options.totalUsers ?? users.length;

  getMock.mockImplementation((url: string, config?: GetConfig) => {
    if (url === MAIN_URL) {
      const page = Number(config?.params?.page ?? 0);
      const size = Number(config?.params?.size ?? 4);

      const pendingMain = options.mainResponse?.(page, size);
      if (pendingMain) {
        return pendingMain;
      }

      return Promise.resolve(dashboardResponse(users, page, size, totalUsers));
    }

    if (url === MENTOR_URL || url === STUDENT_URL) {
      const roleName: RoleName = url === MENTOR_URL ? 'MENTOR' : 'STUDENT';
      const page = Number(config?.params?.page ?? 0);
      const size = Number(config?.params?.size ?? 10);
      const roleUsers = users.filter((user) => user.roleName === roleName);

      if (size === 1) {
        if (roleName === 'MENTOR' && options.mentorResponse) {
          return options.mentorResponse();
        }
        if (roleName === 'STUDENT' && options.studentResponse) {
          return options.studentResponse();
        }
        return Promise.resolve(roleResponse(roleName, roleUsers.length));
      }

      const pendingRoleList = options.roleListResponse?.(
        roleName,
        page,
        size,
        roleUsers,
      );
      if (pendingRoleList) {
        return pendingRoleList;
      }

      return Promise.resolve(
        rolePageResponse(roleName, roleUsers, page, size, roleUsers.length),
      );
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

function callsFor(url: string, size?: number) {
  return getMock.mock.calls.filter(([calledUrl, config]) => {
    if (calledUrl !== url) return false;
    if (size === undefined) return true;
    return Number((config as GetConfig | undefined)?.params?.size) === size;
  });
}

function scanCalls() {
  return callsFor(MAIN_URL, 50);
}

function roleCountCallCount() {
  return getMock.mock.calls.filter(([url, config]) => {
    const size = Number((config as GetConfig | undefined)?.params?.size);
    return String(url).includes('api/v1/admin/users/role/') && size === 1;
  }).length;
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

    const goToLastAllPage = async () => {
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

    // The last All Users page only contains User16 (a student), so filtering by
    // mentors must reset to page 0 of the globally filtered result.
    await goToLastAllPage();
    await user.click(screen.getByRole('button', { name: 'Mentors (9)' }));

    await screen.findByText(/Showing 1-4 of 9 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User16 Test')).not.toBeInTheDocument();

    // Move to the last filtered Mentors page, then switch main tab.
    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-8 of 9 users/);
    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 9-9 of 9 users/);

    await user.click(screen.getByRole('button', { name: 'Students (8)' }));
    await screen.findByText(/Showing 1-4 of 8 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    // The role dropdown also resets pagination.
    await user.click(screen.getByRole('button', { name: 'All Users (17)' }));
    await goToLastAllPage();
    const roleSelect = screen.getByDisplayValue('All Roles');
    await user.selectOptions(roleSelect, 'MENTOR');

    await screen.findByText(/Showing 1-4 of 9 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User16 Test')).not.toBeInTheDocument();

    // The status dropdown also resets pagination and scans the complete dataset.
    await user.selectOptions(roleSelect, 'All');
    await goToLastAllPage();
    await user.selectOptions(screen.getByDisplayValue('Any Status'), 'Inactive');

    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User16 Test').length).toBeGreaterThan(0);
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
    expect(roleCountCallCount()).toBe(2);

    const bannedButton = screen.getByRole('button', { name: 'Banned' });
    expect(bannedButton).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Banned \(/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mentors (9)' }));
    await screen.findByText(/Showing 1-4 of 9 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Students (8)' }));
    await screen.findByText(/Showing 1-4 of 8 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.click(bannedButton);
    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All Users (17)' }));
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);

    const roleSelect = screen.getByDisplayValue('All Roles');
    await user.selectOptions(roleSelect, 'MENTOR');
    await screen.findByText(/Showing 1-4 of 9 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.selectOptions(roleSelect, 'All');
    const statusSelect = screen.getByDisplayValue('Any Status');
    await user.selectOptions(statusSelect, 'Inactive');
    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();

    await user.selectOptions(statusSelect, 'Active');
    await screen.findByText(/Showing 1-4 of 15 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();

    await user.selectOptions(statusSelect, 'Any');
    await screen.findByText(/Showing 1-4 of 17 users/);
    expect(roleCountCallCount()).toBe(2);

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
    expect(roleCountCallCount()).toBe(2);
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

  it('filters mentors globally from later All Users pages and paginates the filtered result', async () => {
    const users = makeUsers([
      ...Array.from({ length: 4 }, () => 'STUDENT' as const),
      ...Array.from({ length: 10 }, () => 'MENTOR' as const),
    ]);
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (14)' });
    await screen.findByRole('button', { name: 'Mentors (10)' });
    await screen.findAllByText('User0 Test');
    expect(screen.queryByText('User4 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mentors (10)' }));

    await screen.findByText(/Showing 1-4 of 10 users/);
    expect(screen.getAllByText('User4 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(MENTOR_URL, {
      params: { page: 0, size: 4 },
    });
    expect(getMock).toHaveBeenCalledWith(MAIN_URL, {
      params: { months: 6, page: 0, size: 1 },
    });
    expect(getPaginationButtons().previous).toBeDisabled();
    expect(getPaginationButtons().next).toBeEnabled();

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-8 of 10 users/);
    await screen.findAllByText('User8 Test');
    expect(getMock).toHaveBeenCalledWith(MENTOR_URL, {
      params: { page: 1, size: 4 },
    });

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 9-10 of 10 users/);
    expect(getMock).toHaveBeenCalledWith(MENTOR_URL, {
      params: { page: 2, size: 4 },
    });
    expect(getPaginationButtons().next).toBeDisabled();
    expect(getPaginationButtons().previous).toBeEnabled();

    await user.click(getPaginationButtons().previous);
    await screen.findByText(/Showing 5-8 of 10 users/);
    expect(screen.getByRole('button', { name: 'All Users (14)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mentors (10)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Students (4)' })).toBeInTheDocument();
    expect(roleCountCallCount()).toBe(2);
  });

  it('filters students globally when students only exist on later All Users pages', async () => {
    const users = makeUsers([
      ...Array.from({ length: 4 }, () => 'MENTOR' as const),
      ...Array.from({ length: 6 }, () => 'STUDENT' as const),
    ]);
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'Students (6)' });
    await screen.findAllByText('User0 Test');
    expect(screen.queryByText('User4 Test')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Students (6)' }));

    await screen.findByText(/Showing 1-4 of 6 users/);
    expect(screen.getAllByText('User4 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(STUDENT_URL, {
      params: { page: 0, size: 4 },
    });
    expect(getMock).not.toHaveBeenCalledWith(STUDENT_URL, {
      params: { page: 0, size: 50 },
    });

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-6 of 6 users/);
    expect(getMock).toHaveBeenCalledWith(STUDENT_URL, {
      params: { page: 1, size: 4 },
    });
    expect(getPaginationButtons().next).toBeDisabled();
  });

  it('scans all backend pages for Banned users and keeps the global counters unchanged', async () => {
    const roles = Array.from(
      { length: 60 },
      (_, index) => (index % 2 === 0 ? 'MENTOR' : 'STUDENT') as 'MENTOR' | 'STUDENT',
    );
    const users = makeUsers(roles, [0, 55]);
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (60)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Banned' }));

    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User55 Test').length).toBeGreaterThan(0);
    expect(scanCalls()).toHaveLength(2);
    expect(getMock).toHaveBeenCalledWith(MAIN_URL, {
      params: { months: 6, page: 0, size: 50 },
    });
    expect(getMock).toHaveBeenCalledWith(MAIN_URL, {
      params: { months: 6, page: 1, size: 50 },
    });
    expect(screen.getByRole('button', { name: 'All Users (60)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mentors (30)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Students (30)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Banned \(/ })).not.toBeInTheDocument();
  });

  it('excludes disabled users from Active globally and includes them in Inactive across pages', async () => {
    const users = makeUsers(Array.from({ length: 10 }, () => 'STUDENT' as const), [8]);
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'Students (10)' });
    await screen.findAllByText('User0 Test');

    const statusSelect = screen.getByDisplayValue('Any Status');
    await user.selectOptions(statusSelect, 'Active');

    await screen.findByText(/Showing 1-4 of 9 users/);
    expect(scanCalls()).toHaveLength(1);

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-8 of 9 users/);
    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 9-9 of 9 users/);
    expect(screen.getAllByText('User9 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User8 Test')).not.toBeInTheDocument();
    expect(getPaginationButtons().next).toBeDisabled();
    expect(scanCalls()).toHaveLength(1);

    await user.selectOptions(statusSelect, 'Inactive');

    await screen.findByText(/Showing 1-1 of 1 users/);
    expect(screen.getAllByText('User8 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User9 Test')).not.toBeInTheDocument();
    expect(scanCalls()).toHaveLength(2);
    expect(getPaginationButtons().previous).toBeDisabled();
    expect(getPaginationButtons().next).toBeDisabled();
  });

  it('caches Banned scan results while navigating locally filtered pages', async () => {
    const users = makeUsers(
      Array.from({ length: 12 }, () => 'STUDENT' as const),
      [0, 1, 2, 3, 4, 5],
    );
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (12)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Banned' }));

    await screen.findByText(/Showing 1-4 of 6 users/);
    expect(scanCalls()).toHaveLength(1);

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-6 of 6 users/);
    await screen.findAllByText('User5 Test');
    expect(scanCalls()).toHaveLength(1);
    expect(getPaginationButtons().next).toBeDisabled();
    expect(getPaginationButtons().previous).toBeEnabled();

    await user.click(getPaginationButtons().previous);
    await screen.findByText(/Showing 1-4 of 6 users/);
    expect(scanCalls()).toHaveLength(1);
    expect(getPaginationButtons().previous).toBeDisabled();
  });

  it('combines role and status filters by scanning only the selected role dataset', async () => {
    const users = makeUsers(
      [
        'MENTOR', 'MENTOR', 'MENTOR', 'MENTOR', 'MENTOR',
        'STUDENT', 'STUDENT', 'STUDENT', 'STUDENT', 'STUDENT',
      ],
      [1, 4, 6, 9],
    );
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'Mentors (5)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Mentors (5)' }));
    await screen.findByText(/Showing 1-4 of 5 users/);

    const statusSelect = screen.getByDisplayValue('Any Status');
    await user.selectOptions(statusSelect, 'Active');

    await screen.findByText(/Showing 1-3 of 3 users/);
    expect(screen.getAllByText('User0 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User1 Test')).not.toBeInTheDocument();
    expect(screen.queryByText('User4 Test')).not.toBeInTheDocument();
    expect(screen.queryByText('User5 Test')).not.toBeInTheDocument();
    expect(scanCalls()).toHaveLength(0);
    expect(callsFor(MENTOR_URL, 50)).toHaveLength(1);

    await user.selectOptions(statusSelect, 'Inactive');

    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User4 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(scanCalls()).toHaveLength(0);
    expect(callsFor(MENTOR_URL, 50)).toHaveLength(2);
    expect(getMock).not.toHaveBeenCalledWith(STUDENT_URL, {
      params: { page: 0, size: 50 },
    });
  });

  it('shows an explicit error without partial results when the status scan limit is exceeded', async () => {
    const users = makeUsers(Array.from({ length: 60 }, () => 'STUDENT' as const));
    mockApi({ users, totalUsers: 501 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (501)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Banned' }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/500-user limit/)).toBeInTheDocument();
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(screen.getByText(/Showing 0-0 of 0 users/)).toBeInTheDocument();
    expect(scanCalls()).toHaveLength(1);
    expect(getMock).not.toHaveBeenCalledWith(MAIN_URL, {
      params: { months: 6, page: 1, size: 50 },
    });
  });

  it('shows an explicit error when a status scan request fails', async () => {
    mockApi({
      mainResponse: (_page, size) =>
        size === 50 ? Promise.reject(new Error('scan failed')) : undefined,
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (17)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Banned' }));

    const alert = await screen.findByRole('alert');
    expect(
      within(alert).getByText(/Unable to load users for the selected status filter/),
    ).toBeInTheDocument();
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(screen.getByText(/Showing 0-0 of 0 users/)).toBeInTheDocument();
  });

  it('treats contradictory filters as an empty result without extra list requests', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User0 Test');
    await user.click(screen.getByRole('button', { name: 'Mentors (9)' }));
    await screen.findByText(/Showing 1-4 of 9 users/);

    const roleSelect = screen.getByDisplayValue('All Roles');
    await user.selectOptions(roleSelect, 'STUDENT');

    await screen.findByText(/Showing 0-0 of 0 users/);
    expect(
      screen.getByText('No users found matching the selected filters.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(callsFor(STUDENT_URL, 4)).toHaveLength(0);
    expect(getPaginationButtons().previous).toBeDisabled();
    expect(getPaginationButtons().next).toBeDisabled();

    await user.selectOptions(roleSelect, 'All');
    await screen.findByText(/Showing 1-4 of 9 users/);
  });

  it('shows a scan loading state and hides previous-page rows until Banned results resolve', async () => {
    const pendingScan = deferred<unknown>();
    mockApi({
      mainResponse: (_page, size) => (size === 50 ? pendingScan.promise : undefined),
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: 'All Users (17)' });
    await screen.findAllByText('User0 Test');

    await user.click(screen.getByRole('button', { name: 'Banned' }));

    expect(
      await screen.findByText('Scanning all matching users for this status filter...'),
    ).toBeInTheDocument();
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
    expect(getPaginationButtons().next).toBeDisabled();
    expect(getPaginationButtons().previous).toBeDisabled();

    await act(async () => {
      pendingScan.resolve(dashboardResponse(allUsers, 0, 50, allUsers.length));
    });

    await screen.findByText(/Showing 1-2 of 2 users/);
    expect(screen.getAllByText('User1 Test').length).toBeGreaterThan(0);
    expect(screen.queryByText('User0 Test')).not.toBeInTheDocument();
  });

  it('keeps desktop auto-selection in sync with filtered role pages', async () => {
    setViewportWidth(1400);
    const users = makeUsers([
      ...Array.from({ length: 4 }, () => 'STUDENT' as const),
      ...Array.from({ length: 6 }, () => 'MENTOR' as const),
    ]);
    mockApi({ users });
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User0 Test');
    await waitFor(() => {
      expect(selectedHeadings('User0 Test').length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole('button', { name: 'Mentors (6)' }));
    await screen.findByText(/Showing 1-4 of 6 users/);
    await waitFor(() => {
      expect(selectedHeadings('User4 Test').length).toBeGreaterThan(0);
    });
    expect(selectedHeadings('User0 Test')).toHaveLength(0);

    await user.click(getPaginationButtons().next);
    await screen.findByText(/Showing 5-6 of 6 users/);
    await waitFor(() => {
      expect(selectedHeadings('User8 Test').length).toBeGreaterThan(0);
    });
    expect(selectedHeadings('User4 Test')).toHaveLength(0);
  });

  it('keeps row actions and modals working for filtered users', async () => {
    setViewportWidth(1000);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByText('User0 Test');
    await user.click(screen.getByRole('button', { name: 'Students (8)' }));
    await screen.findByText(/Showing 1-4 of 8 users/);

    await user.click(screen.getAllByTitle('Send Email')[0]);
    expect(await screen.findByText('email-modal user-1')).toBeInTheDocument();

    await user.click(screen.getAllByTitle('Assign Badge')[0]);
    expect(await screen.findByText('assign-badge-modal user-1')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Notification/ })[0]);
    expect(await screen.findByText('notification-modal user-1')).toBeInTheDocument();
  });
});
