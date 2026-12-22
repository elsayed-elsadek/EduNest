

import api from '../api';
import { useQuery, useMutation } from '@tanstack/react-query';
import { NOTIFICATION_TYPES } from '../../types/mentornotification.types';
import { formatTimeAgo } from '../../utils/formatTimeago';
import type {
  AdminDashboardApiResponse,
  StatCardData,
  ChartPoint,
  TopMentor,
  ActivityEvent,
  ActivityType,
  AdminUsersDashboardSummaryResponse,
  AdminUsersByRoleResponse,
  AdminUsersEffectiveStatus,
  AdminUsersListPage,
  UserSummaryData,
} from '../../types/admin-role-types/admin-dash.types';

export interface UserDetailsResponse {
  apiResponse: {
    message: string;
    mentorDetails?: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      profileImageUrl: string | null;
      enabled: boolean;
      bio: string;
      jobTitle: string;
      yearsOfExperience: number;
      totalSessions: number;
      totalStudents: number;
      averageRating: number;
      totalBadges: number;
      mentorshipCount: number;
      socialMedia: Array<{ name: string; url: string }>;
      adminBadges: unknown[];
    };
    studentDetails?: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      profileImageUrl: string | null;
      enabled: boolean;
      educationalLevel: string;
      bio: string;
      jobTitle: string;
      totalEnrollments: number;
      totalCompletedMentorships: number;
      totalBadgesEarned: number;
      socialMedia: Array<{ name: string; url: string }>;
      adminBadges: unknown[];
    };
  };
}

export const ADMIN_DASHBOARD_KEY = ['admin', 'dashboard', 'full'] as const;

const fetchAdminDashboard = async (months: number): Promise<AdminDashboardApiResponse> => {
  const { data } = await api.get<AdminDashboardApiResponse>('api/v1/admin/dashboard/full', {
    params: {
      months,
      notificationPage: 0,
      notificationSize: 10,
      mentorPage: 0,
      mentorSize: 10,
    },
  });
  return data;
};

// ── Helpers ──────────────────────────────────────────────────────────────────
const formatRevenue = (amount: number): string => {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${amount.toFixed(2)}`;
};

const formatCount = (n: number): string => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const shortMonth = (month: string): string => month.slice(0, 3).toUpperCase();

const notifTypeToActivityType = (type: string): ActivityType => {
  const upperType = type?.toUpperCase() ?? '';

  const map: Record<string, ActivityType> = {
    ANNOUNCEMENT: NOTIFICATION_TYPES.ANNOUNCEMENT,
    QUIZ:         NOTIFICATION_TYPES.QUIZ,
    SESSION:      NOTIFICATION_TYPES.SESSION,
    TASK:         NOTIFICATION_TYPES.TASK,
    PROJECT:      NOTIFICATION_TYPES.PROJECT,
    SUPPORT:      NOTIFICATION_TYPES.SUPPORT,
    BADGE:        NOTIFICATION_TYPES.BADGE,
    CERTIFICATE:  NOTIFICATION_TYPES.CERTIFICATE,
    LIVE_SESSION: NOTIFICATION_TYPES.LIVE_SESSION,
    MENTORSHIP:   NOTIFICATION_TYPES.MENTORSHIP,
    REVIEW:       NOTIFICATION_TYPES.REVIEW,
    VERIFIED:     'verified',
    ALERT:        'alert',
    PAYMENT:      'payment',
  };

  return map[upperType] ?? 'other';
};

const timeAgo = (dateStr: string): string => formatTimeAgo(dateStr);

// ── Transform ─────────────────────────────────────────────────────────────────
const transformDashboardData = (raw: AdminDashboardApiResponse) => {
  const { cards, sessionsChart, notifications, topMentors } = raw.apiResponse.dashboard;

  const stats: StatCardData[] = [
    { id: 'students', label: 'Total Students', value: formatCount(cards.totalStudents), iconType: 'students' },
    { id: 'mentors', label: 'Total Mentors', value: formatCount(cards.totalMentors), iconType: 'mentors' },
    { id: 'mentorships', label: 'Active Mentorships', value: formatCount(cards.activeMentorships), iconType: 'mentorships' },
    { id: 'revenue', label: 'Total Revenue', value: formatRevenue(cards.totalRevenue), iconType: 'revenue' },
  ];

  const chartData: ChartPoint[] = sessionsChart.map(p => ({
    month: `${shortMonth(p.month)} ${p.year}`,
    sessions: p.totalSessions,
  }));

  const mentors: TopMentor[] = topMentors.content.map((m, i) => ({
    rank: i + 1,
    name: m.fullName,
    email: m.email,
    students: m.totalStudents,
    revenue: formatRevenue(m.totalRevenue),
    profileImageUrl: m.profileImageUrl,
  }));

  const events: ActivityEvent[] = notifications.content.map(n => ({
    id: n.id,
    type: notifTypeToActivityType(n.type),
    title: n.title,
    description: n.content,
    timeLabel: timeAgo(n.createdAt),
    rawTime: n.createdAt,
    isAlert: n.type?.toUpperCase() === 'ALERT',
  }));

  return { stats, chartData, mentors, events };
};

export const useAdminDashboard = (months = 0) => {
  return useQuery({
    queryKey: [...ADMIN_DASHBOARD_KEY, { months }],
    queryFn: () => fetchAdminDashboard(months),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    select: transformDashboardData,
  });
};

// ── Users Dashboard ───────────────────────────────────────────────────────────
export const ADMIN_USERS_DASHBOARD_KEY = ['admin', 'users', 'dashboard-summary'] as const;

const fetchAdminUsersDashboard = async (
  months: number,
  page: number,
  size: number,
): Promise<AdminUsersDashboardSummaryResponse> => {
  const { data } = await api.get<AdminUsersDashboardSummaryResponse>(
    'api/v1/admin/users/dashboard-summary',
    { params: { months, page, size } },
  );
  return data;
};

export const useAdminUsersDashboard = (months = 6, page = 0, size = 10) => {
  return useQuery({
    queryKey: [...ADMIN_USERS_DASHBOARD_KEY, { months, page, size }],
    queryFn:  () => fetchAdminUsersDashboard(months, page, size),
    staleTime: 5  * 60 * 1000,
    gcTime:    15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
};

export type AdminUsersRoleCountRole = 'MENTOR' | 'STUDENT';

export const ADMIN_USERS_ROLE_COUNT_KEY = ['admin', 'users', 'role-count'] as const;

const fetchAdminUsersRoleCount = async (roleName: AdminUsersRoleCountRole): Promise<number> => {
  const { data } = await api.get<AdminUsersByRoleResponse>(
    `api/v1/admin/users/role/${encodeURIComponent(roleName)}`,
    { params: { page: 0, size: 1 } },
  );
  const totalElements = data?.apiResponse?.users?.totalElements;
  if (typeof totalElements !== 'number' || !Number.isInteger(totalElements) || totalElements < 0) {
    throw new Error(`Invalid totalElements for role ${roleName}`);
  }
  return totalElements;
};

export const useAdminUsersRoleCount = (roleName: AdminUsersRoleCountRole) => {
  return useQuery({
    queryKey: [...ADMIN_USERS_ROLE_COUNT_KEY, roleName],
    queryFn: () => fetchAdminUsersRoleCount(roleName),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
};

// ── Users List by Role ───────────────────────────────────────────────────────
export const ADMIN_USERS_ROLE_LIST_KEY = ['admin', 'users', 'role-list'] as const;

const parseAdminUsersPage = (raw: unknown, context: string): AdminUsersListPage => {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid ${context} response`);
  }

  const candidate = raw as Partial<AdminUsersListPage>;
  const valid =
    Array.isArray(candidate.content) &&
    typeof candidate.page === 'number' &&
    Number.isInteger(candidate.page) &&
    candidate.page >= 0 &&
    typeof candidate.size === 'number' &&
    Number.isInteger(candidate.size) &&
    candidate.size > 0 &&
    typeof candidate.totalElements === 'number' &&
    Number.isInteger(candidate.totalElements) &&
    candidate.totalElements >= 0 &&
    typeof candidate.totalPages === 'number' &&
    Number.isInteger(candidate.totalPages) &&
    candidate.totalPages >= 0;

  if (!valid) {
    throw new Error(`Invalid ${context} response`);
  }

  return {
    content: candidate.content as UserSummaryData[],
    page: candidate.page as number,
    size: candidate.size as number,
    totalElements: candidate.totalElements as number,
    totalPages: candidate.totalPages as number,
  };
};

const fetchAdminUsersByRolePage = async (
  roleName: AdminUsersRoleCountRole,
  page: number,
  size: number,
): Promise<AdminUsersListPage> => {
  const { data } = await api.get<AdminUsersByRoleResponse>(
    `api/v1/admin/users/role/${encodeURIComponent(roleName)}`,
    { params: { page, size } },
  );
  return parseAdminUsersPage(data?.apiResponse?.users, `role ${roleName} users`);
};

export const useAdminUsersByRole = (
  roleName: AdminUsersRoleCountRole | null,
  page = 0,
  size = 10,
) => {
  return useQuery<AdminUsersListPage>({
    queryKey: [...ADMIN_USERS_ROLE_LIST_KEY, { roleName, page, size }],
    queryFn: () => {
      if (!roleName) {
        throw new Error('Role is required');
      }
      return fetchAdminUsersByRolePage(roleName, page, size);
    },
    enabled: roleName !== null,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: (previousData, previousQuery) => {
      if (!previousData || !previousQuery) return undefined;
      const previousParams = previousQuery.queryKey[3] as
        | { roleName?: string | null; size?: number }
        | undefined;
      if (
        previousQuery.queryKey[2] !== 'role-list' ||
        previousParams?.roleName !== roleName ||
        previousParams?.size !== size
      ) {
        return undefined;
      }
      return previousData;
    },
  });
};

// ── Users List by Status (bounded client-side scan) ──────────────────────────
export const ADMIN_USERS_STATUS_SCAN_KEY = ['admin', 'users', 'status-scan'] as const;
export const ADMIN_USERS_STATUS_SCAN_PAGE_SIZE = 50;

/**
 * Status/ban filtering has no backend parameter. Scanning more than 500 users
 * (10 pages of 50) would multiply API requests, latency, and memory pressure,
 * so this conservative cap is kept in one configurable constant.
 */
export const ADMIN_USERS_STATUS_SCAN_MAX_USERS = 500;

export class AdminUsersStatusScanLimitError extends Error {
  readonly totalUsers: number;
  readonly maxUsers: number;

  constructor(totalUsers: number, maxUsers: number) {
    super(`Status filtering requires scanning ${totalUsers} users, exceeding the ${maxUsers}-user limit.`);
    this.name = 'AdminUsersStatusScanLimitError';
    this.totalUsers = totalUsers;
    this.maxUsers = maxUsers;
  }
}

const fetchAdminUsersStatusScan = async (
  roleName: AdminUsersRoleCountRole | null,
  status: AdminUsersEffectiveStatus,
): Promise<UserSummaryData[]> => {
  const maxPages = Math.ceil(ADMIN_USERS_STATUS_SCAN_MAX_USERS / ADMIN_USERS_STATUS_SCAN_PAGE_SIZE);

  const fetchScanPage = async (page: number): Promise<AdminUsersListPage> => {
    if (roleName) {
      return fetchAdminUsersByRolePage(roleName, page, ADMIN_USERS_STATUS_SCAN_PAGE_SIZE);
    }

    const { data } = await api.get<AdminUsersDashboardSummaryResponse>(
      'api/v1/admin/users/dashboard-summary',
      { params: { months: 6, page, size: ADMIN_USERS_STATUS_SCAN_PAGE_SIZE } },
    );
    return parseAdminUsersPage(
      data?.apiResponse?.dashboardSummary?.allUsersPaginated,
      'all users status scan',
    );
  };

  const firstPage = await fetchScanPage(0);
  if (
    firstPage.totalElements > ADMIN_USERS_STATUS_SCAN_MAX_USERS ||
    firstPage.totalPages > maxPages
  ) {
    throw new AdminUsersStatusScanLimitError(
      firstPage.totalElements,
      ADMIN_USERS_STATUS_SCAN_MAX_USERS,
    );
  }

  const allUsers = [...firstPage.content];

  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const nextPage = await fetchScanPage(page);
    if (
      nextPage.totalElements > ADMIN_USERS_STATUS_SCAN_MAX_USERS ||
      nextPage.totalPages > maxPages
    ) {
      throw new AdminUsersStatusScanLimitError(
        nextPage.totalElements,
        ADMIN_USERS_STATUS_SCAN_MAX_USERS,
      );
    }
    allUsers.push(...nextPage.content);
    if (allUsers.length > ADMIN_USERS_STATUS_SCAN_MAX_USERS) {
      throw new AdminUsersStatusScanLimitError(
        allUsers.length,
        ADMIN_USERS_STATUS_SCAN_MAX_USERS,
      );
    }
  }

  return allUsers.filter((user) =>
    status === 'ACTIVE' ? user.enabled === true : user.enabled === false,
  );
};

export const useAdminUsersStatusScan = (
  roleName: AdminUsersRoleCountRole | null,
  status: AdminUsersEffectiveStatus | null,
) => {
  return useQuery<UserSummaryData[]>({
    queryKey: [...ADMIN_USERS_STATUS_SCAN_KEY, { role: roleName ?? 'ALL', status }],
    queryFn: () => {
      if (!status) {
        throw new Error('Status is required');
      }
      return fetchAdminUsersStatusScan(roleName, status);
    },
    enabled: status !== null,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: () => undefined,
  });
};

// ── User Details ──────────────────────────────────────────────────────────────
export const ADMIN_USER_DETAILS_KEY = ['admin', 'users', 'details'] as const;

const fetchAdminUserDetails = async (id: string): Promise<UserDetailsResponse> => {
  const { data } = await api.get<UserDetailsResponse>(`api/v1/admin/users/${id}`);
  return data;
};

export const useAdminUserDetails = (id: string | null) => {
  return useQuery({
    queryKey: [...ADMIN_USER_DETAILS_KEY, id],
    queryFn:  () => fetchAdminUserDetails(id!),
    enabled:  !!id,
    staleTime: 2 * 60 * 1000,
  });
};

// ── Send Notification ─────────────────────────────────────────────────────────
export interface SendNotificationPayload {
  userId: string;
  title: string;
  content: string;
}

const sendAdminNotification = async (payload: SendNotificationPayload) => {
  const { data } = await api.post('api/v1/admin/users/send-notification', payload);
  return data;
};

export const useAdminSendNotification = () => {
  return useMutation({ mutationFn: sendAdminNotification });
};

// ── Send Email ────────────────────────────────────────────────────────────────
export interface SendEmailPayload {
  userId: string;
  subject: string;
  message: string;
}

const sendAdminEmail = async (payload: SendEmailPayload) => {
  const { data } = await api.post('api/v1/admin/users/send-email', payload);
  return data;
};

export const useAdminSendEmail = () => {
  return useMutation({ mutationFn: sendAdminEmail });
};

// ── Assign Badge ──────────────────────────────────────────────────────────────
export interface AssignBadgePayload {
  userId: string;
  badgeId: string;
  recognitionNote: string;
}

const assignAdminBadge = async (payload: AssignBadgePayload) => {
  const { data } = await api.post('api/admin/badges/assign', payload);
  return data;
};

export const useAdminAssignBadge = () => {
  return useMutation({ mutationFn: assignAdminBadge });
};

// ── Remove Badge ──────────────────────────────────────────────────────────────
const removeAdminBadge = async (userBadgeId: string) => {
  const { data } = await api.delete(`api/admin/badges/${userBadgeId}`);
  return data;
};

export const useAdminRemoveBadge = () => {
  return useMutation({ mutationFn: removeAdminBadge });
};

// ── User Badges ───────────────────────────────────────────────────────────────
export interface AdminUserBadge {
  id: string;
  userId: string;
  userFullName: string;
  badgeId: string;
  badgeName: string;
  badgeDescription: string;
  badgeType: string;
  recognitionNote: string;
  awardedAt: string;
}

export interface UserBadgesResponse {
  apiResponse: {
    badges: AdminUserBadge[];
    message: string;
  };
}

const fetchUserBadges = async (userId: string): Promise<UserBadgesResponse> => {
  const { data } = await api.get<UserBadgesResponse>(`api/users/${userId}/badges`);
  return data;
};

export const useAdminUserBadges = (userId: string | null) => {
  return useQuery({
    queryKey: ['admin', 'users', 'badges', userId],
    queryFn:  () => fetchUserBadges(userId!),
    enabled:  !!userId,
    staleTime: 1 * 60 * 1000,
  });
};

export interface CreateBadgePayload {
  name: string;
  description: string;
  type: 'ACADEMIC_EXCELLENCE' | 'TOP_MENTOR' | 'COMMUNITY_LEADER' | 'INNOVATOR_AWARD';
}

export interface CreateBadgeResponse {
  apiResponse: {
    badge: {
      id: string;
      name: string;
      description: string;
      type: string;
    };
    message: string;
  };
}

const createAdminBadge = async (payload: CreateBadgePayload): Promise<CreateBadgeResponse> => {
  const { data } = await api.post<CreateBadgeResponse>('api/admin/badges', payload);
  return data;
};

export const useAdminCreateBadge = () => {
  return useMutation({
    mutationFn: createAdminBadge,
  });
};

export interface AdminBadge {
  id: string;
  name: string;
  description: string;
  type: string;
}

export interface GetAllBadgesResponse {
  apiResponse: {
    badges: AdminBadge[];
    message: string;
  };
}

const fetchAllAdminBadges = async (): Promise<GetAllBadgesResponse> => {
  const { data } = await api.get<GetAllBadgesResponse>('api/admin/badges');
  return data;
};

export const useAdminAllBadges = () => {
  return useQuery({
    queryKey: ['admin', 'badges', 'all'] as const,
    queryFn: fetchAllAdminBadges,
    staleTime: 5 * 60 * 1000,
  });
};

const deleteAdminBadge = async (badgeId: string): Promise<void> => {
  await api.delete(`api/admin/badges/delete/${badgeId}`);
};

export const useAdminDeleteBadge = () => {
  return useMutation({
    mutationFn: deleteAdminBadge,
  });
};

// ── 🆕 Delete Single Notification ────────────────────────────────────────────
// DELETE /api/v1/admin/notifications/{id}
const deleteAdminNotification = async (id: string) => {
  const { data } = await api.delete(`api/v1/admin/notifications/${id}`);
  return data;
};

export const useAdminDeleteNotification = () => {
  return useMutation({ mutationFn: deleteAdminNotification });
};

// ── 🆕 Delete ALL Notifications ───────────────────────────────────────────────
// DELETE /api/v1/admin/notifications/delete-all
const deleteAllAdminNotifications = async () => {
  const { data } = await api.delete('api/v1/admin/notifications/delete-all');
  return data;
};

export const useAdminDeleteAllNotifications = () => {
  return useMutation({ mutationFn: deleteAllAdminNotifications });
};