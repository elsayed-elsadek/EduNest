import React, { useState, useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useAdminUsersDashboard,
  useAdminUsersRoleCount,
  useAdminUsersByRole,
  useAdminUsersStatusScan,
  AdminUsersStatusScanLimitError,
  ADMIN_USERS_STATUS_SCAN_MAX_USERS,
  useAdminUserDetails,
  ADMIN_USER_DETAILS_KEY
} from '../../../services/admin-role-service/Admindashboardservice';
import type {
  AdminUsersDashboardSummaryResponse,
  AdminUsersMainFilter,
  AdminUsersRoleFilter,
  AdminUsersStatusFilter,
  UserSummaryData,
} from '../../../types/admin-role-types/admin-dash.types';
import { deriveAdminUsersCriteria } from './userListFilters';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import {  Bell, ChevronDown, Loader2, X, Github, Linkedin, Globe, Award, Trash2 } from 'lucide-react';
import UserList from './components/UserList';
import { getAssetUrl } from '../../../config/env';
import { isSafeExternalUrl } from '../../../utils/safeExternalUrl';
import SendNotificationModal from './components/SendNotificationModal';
import SendEmailModal from './components/SendEmailModal';
import AssignBadgeModal from './components/AssignBadgeModal';
import UserBadgesModal from './components/UserBadgesModal';
import CreateBadgeModal from './components/CreateBadgeModal';
import DeleteBadgeModal from './components/DeleteBadgeModal';

type UnknownBadge = {
  badge?: { id?: number; title?: string };
  badgeId?: string;
  id?: number;
  userBadgeId?: string;
  badgeTitle?: string;
  recognitionNote?: string;
  name?: string;
  description?: string;
  type?: string;
};

const Users: React.FC = () => {
  const [page, setPage] = useState(0);
  const size = 4;
  const [months, setMonths] = useState(6);
  const [period, setPeriod] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [mainFilter, setMainFilter] = useState<AdminUsersMainFilter>('All');
  const [roleFilter, setRoleFilter] = useState<AdminUsersRoleFilter>('All');
  const [statusFilter, setStatusFilter] = useState<AdminUsersStatusFilter>('Any');
  const [selectedUser, setSelectedUser] = useState<UserSummaryData | null>(null);
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
  const [isBadgesListModalOpen, setIsBadgesListModalOpen] = useState(false);
  const [badgesListModalMode, setBadgesListModalMode] = useState<'view' | 'remove'>('view');
  const [badgesListUser, setBadgesListUser] = useState<UserSummaryData | null>(null);
  const [isCreateBadgeModalOpen, setIsCreateBadgeModalOpen] = useState(false);
  const [isDeleteBadgeModalOpen, setIsDeleteBadgeModalOpen] = useState(false);
  const [lastOverviewSummary, setLastOverviewSummary] = useState<
    AdminUsersDashboardSummaryResponse['apiResponse']['dashboardSummary'] | null
  >(null);

  const queryClient = useQueryClient();

  const criteria = useMemo(
    () => deriveAdminUsersCriteria(mainFilter, roleFilter, statusFilter),
    [mainFilter, roleFilter, statusFilter],
  );
  const usesDashboardList = !criteria.hasConflict && criteria.role === null && criteria.status === null;
  const usesRoleList = !criteria.hasConflict && criteria.role !== null && criteria.status === null;
  const usesStatusScan = !criteria.hasConflict && criteria.status !== null;

  const handleMainFilterChange = (nextFilter: AdminUsersMainFilter) => {
    setMainFilter(nextFilter);
    setPage(0);
  };

  const handleRoleFilterChange = (nextFilter: AdminUsersRoleFilter) => {
    setRoleFilter(nextFilter);
    setPage(0);
  };

  const handleStatusFilterChange = (nextFilter: AdminUsersStatusFilter) => {
    setStatusFilter(nextFilter);
    setPage(0);
  };

  // When the list uses a different endpoint, keep a lightweight dashboard query
  // for the chart and the global unfiltered All Users counter.
  const dashboardPage = usesDashboardList ? page : 0;
  const dashboardSize = usesDashboardList ? size : 1;
  const dashboardQuery = useAdminUsersDashboard(months, dashboardPage, dashboardSize);

  const {
    data: totalMentors,
    isLoading: isMentorsCountLoading,
    isError: isMentorsCountError,
  } = useAdminUsersRoleCount('MENTOR');
  const {
    data: totalStudents,
    isLoading: isStudentsCountLoading,
    isError: isStudentsCountError,
  } = useAdminUsersRoleCount('STUDENT');

  const roleListQuery = useAdminUsersByRole(
    usesRoleList ? criteria.role : null,
    page,
    size,
  );
  const statusScanQuery = useAdminUsersStatusScan(
    usesStatusScan ? criteria.role : null,
    usesStatusScan ? criteria.status : null,
  );

  const dashboardSummary = dashboardQuery.data?.apiResponse?.dashboardSummary;

  useEffect(() => {
    if (dashboardSummary) {
      setLastOverviewSummary(dashboardSummary);
    }
  }, [dashboardSummary]);

  const overviewSummary = dashboardSummary ?? lastOverviewSummary;
  const monthlyUsers = overviewSummary?.monthlyUsers || [];
  const allUsersPaginated = dashboardSummary?.allUsersPaginated;
  const allUsersCount = overviewSummary?.allUsersPaginated?.totalElements ?? 0;

  const listState = useMemo(() => {
    let users: UserSummaryData[] = [];
    let totalElements = 0;
    let totalPages = 0;
    let isPageLoading = false;
    let listErrorMessage: string | null = null;
    let listLoadingMessage: string | null = null;

    if (criteria.hasConflict) {
      // Contradictory filters represent an empty intersection.
    } else if (usesDashboardList) {
      const dashboardPageData = allUsersPaginated;
      const placeholderHasMismatchedSize =
        dashboardQuery.isPlaceholderData && dashboardPageData?.size !== size;
      const placeholderHasMismatchedPage =
        dashboardQuery.isPlaceholderData && dashboardPageData?.page !== page;

      if (dashboardPageData && !placeholderHasMismatchedSize) {
        totalElements = dashboardPageData.totalElements || 0;
        totalPages = dashboardPageData.totalPages || 0;
        users = placeholderHasMismatchedPage ? [] : dashboardPageData.content || [];
      }

      isPageLoading = dashboardQuery.isFetching;
      if (dashboardQuery.isError) {
        users = [];
        totalElements = 0;
        totalPages = 0;
        isPageLoading = false;
        listErrorMessage = 'Unable to load users. Please try again.';
      }
    } else if (usesRoleList) {
      const rolePageData = roleListQuery.data;
      if (rolePageData) {
        users = rolePageData.content;
        totalElements = rolePageData.totalElements;
        totalPages = rolePageData.totalPages;
      }

      isPageLoading = roleListQuery.isFetching;
      if (roleListQuery.isError) {
        users = [];
        totalElements = 0;
        totalPages = 0;
        isPageLoading = false;
        listErrorMessage = 'Unable to load users for the selected role. Please try again.';
      }
    } else if (usesStatusScan) {
      const scannedUsers = statusScanQuery.data;
      if (scannedUsers) {
        totalElements = scannedUsers.length;
        totalPages = Math.ceil(totalElements / size);
        users = scannedUsers.slice(page * size, (page + 1) * size);
      }

      isPageLoading = statusScanQuery.isFetching;
      listLoadingMessage = statusScanQuery.isFetching
        ? 'Scanning all matching users for this status filter...'
        : null;

      if (statusScanQuery.isError) {
        users = [];
        totalElements = 0;
        totalPages = 0;
        isPageLoading = false;
        listLoadingMessage = null;
        listErrorMessage = statusScanQuery.error instanceof AdminUsersStatusScanLimitError
          ? `Status filtering is unavailable because the required scan exceeds the ${ADMIN_USERS_STATUS_SCAN_MAX_USERS}-user limit. Select a role to narrow the list or clear the status filter.`
          : 'Unable to load users for the selected status filter. Please try again.';
      }
    }

    return {
      users,
      totalElements,
      totalPages,
      isPageLoading,
      listErrorMessage,
      listLoadingMessage,
    };
  }, [
    criteria,
    usesDashboardList,
    usesRoleList,
    usesStatusScan,
    allUsersPaginated,
    dashboardQuery.isPlaceholderData,
    dashboardQuery.isFetching,
    dashboardQuery.isError,
    roleListQuery.data,
    roleListQuery.isFetching,
    roleListQuery.isError,
    statusScanQuery.data,
    statusScanQuery.isFetching,
    statusScanQuery.isError,
    statusScanQuery.error,
    page,
    size,
  ]);

  const {
    users,
    totalElements,
    totalPages,
    isPageLoading,
    listErrorMessage,
    listLoadingMessage,
  } = listState;

  // مزامنة المستخدم المحدد مع الصفحة الحالية:
  // - على الشاشات الكبيرة جداً (Desktop XL) يتم اختيار أول مستخدم في الصفحة.
  // - على الشاشات الأصغر يتم إغلاق التفاصيل إذا لم يعد المستخدم المحدد ضمن الصفحة.
  useEffect(() => {
    if (users.length === 0) {
      if (selectedUser) {
        setSelectedUser(null);
      }
      return;
    }

    const selectedIsOnCurrentPage = selectedUser
      ? users.some((user) => user.id === selectedUser.id)
      : false;

    if (selectedIsOnCurrentPage) {
      return;
    }

    const isLargeDesktop = window.innerWidth >= 1280; // xl breakpoint
    if (isLargeDesktop) {
      setSelectedUser(users[0]);
    } else if (selectedUser) {
      setSelectedUser(null);
    }
  }, [users, selectedUser]);

  // جلب تفاصيل المستخدم
  const { data: detailsData, isLoading: isDetailsLoading } = useAdminUserDetails(selectedUser?.id || null);
  const studentDetails = detailsData?.apiResponse?.studentDetails;
  const mentorDetails = detailsData?.apiResponse?.mentorDetails;
  const userDetails = mentorDetails || studentDetails;
  const isStudent = selectedUser?.roleName === 'STUDENT' || !!studentDetails;

  if (dashboardQuery.isLoading && !overviewSummary) {
    return (
      <div className="p-8 flex justify-center items-center h-screen text-slate-500 gap-2">
        <Loader2 className="animate-spin text-primary-500" /> Loading user directory...
      </div>
    );
  }

  if (!overviewSummary) {
    return <div className="p-8 flex justify-center items-center h-screen text-red-500">Error loading user directory data.</div>;
  }

  // إعداد بيانات الشارت
  let chartData = [];
  if (period === 'Monthly') {
    const slicedMonthlyUsers = monthlyUsers.slice(-months);
    chartData = slicedMonthlyUsers.map((m) => ({
      name: m.month.substring(0, 3),
      users: m.totalUsers,
    }));
  } else {
    const yearlyMap: Record<number, number> = {};
    monthlyUsers.forEach(m => {
      yearlyMap[m.year] = (yearlyMap[m.year] || 0) + m.totalUsers;
    });
    chartData = Object.entries(yearlyMap).map(([year, users]) => ({
      name: year,
      users: users as number
    }));
  }

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0 && newPage < totalPages) {
      setPage(newPage);
    }
  };

  // مكوّن الشريط الجانبي لعرض تفاصيل المستخدم (تم حمايته من التكرار)
  const SidebarContent = () => {
    if (!selectedUser) return null;
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden relative">
        {/* زر الإغلاق يظهر في كل الشاشات ما عدا الشاشات الكبيرة جداً */}
        <button
          onClick={() => setSelectedUser(null)}
          className="xl:hidden absolute top-4 right-4 z-20 text-white bg-slate-900/30 hover:bg-slate-900/50 p-1.5 rounded-full transition-all focus:outline-none"
          title="Close details"
        >
          <X size={16} />
        </button>
        <div className="h-28 bg-primary-500"></div>

        <div className="absolute top-16 left-1/2 -translate-x-1/2">
          <div className="w-24 h-24 rounded-full border-4 border-white bg-white overflow-hidden shadow-sm">
            {selectedUser.profileImageUrl ? (
              <img src={getAssetUrl(selectedUser.profileImageUrl)} alt={selectedUser.firstName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-primary-100 text-primary-600 font-bold text-3xl">
                {selectedUser.firstName ? selectedUser.firstName[0].toUpperCase() : 'U'}
              </div>
            )}
          </div>
        </div>

        <div className="pt-14 pb-6 px-6 flex flex-col items-center text-center border-b border-slate-100">
          <h2 className="text-xl font-bold text-slate-800">{selectedUser.firstName} {selectedUser.lastName}</h2>
          <p className="text-sm text-slate-500 font-medium capitalize mt-1">
            {isStudent
              ? `student ${studentDetails?.educationalLevel ? `• ${studentDetails.educationalLevel.toLowerCase()}` : ''}`
              : (mentorDetails?.jobTitle || `${selectedUser.roleName.toLowerCase()}`)
            }
          </p>

          <div className="flex w-full gap-3 mt-6">
            <button
              onClick={() => setIsEmailModalOpen(true)}
              className="flex-1 bg-[var(--primary-500)] hover:bg-[var(--primary-dark)] text-white py-2 rounded-lg font-medium text-sm transition-colors shadow-sm"
            >
              Send Email
            </button>
            <button
              onClick={() => setIsNotifModalOpen(true)}
              className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Bell size={16} /> Notification
            </button>
          </div>
        </div>

        {isStudent ? (
          <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/50">
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Enrollments</span>
              <span className="text-lg font-bold text-primary-600 mt-1">{studentDetails?.totalEnrollments ?? 0}</span>
            </div>
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Completed</span>
              <span className="text-lg font-bold text-primary-600 mt-1">{studentDetails?.totalCompletedMentorships ?? 0}</span>
            </div>
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Badges</span>
              <span className="text-lg font-bold text-primary-600 mt-1">{studentDetails?.totalBadgesEarned ?? 0}</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/50">
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Sessions</span>
              <span className="text-lg font-bold text-primary-600 mt-1">{mentorDetails?.totalSessions ?? 0}</span>
            </div>
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Students</span>
              <span className="text-lg font-bold text-primary-600 mt-1">{mentorDetails?.totalStudents ?? 0}</span>
            </div>
            <div className="p-4 flex flex-col items-center">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Score</span>
              <span className="text-lg font-bold text-primary-600 mt-1">
                {mentorDetails?.averageRating ? mentorDetails.averageRating.toFixed(1) : '0.0'}
              </span>
            </div>
          </div>
        )}

        <div className="p-6 flex flex-col gap-6">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Short Bio</h3>
            <p className="text-sm text-slate-600 leading-relaxed min-h-[40px]">
              {userDetails?.bio && userDetails.bio.trim() !== "" ? userDetails.bio : `No bio provided for this user.`}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">Social Media</h3>
            <div className="flex flex-wrap gap-2.5">
              {userDetails?.socialMedia && userDetails.socialMedia.length > 0 ? (
                userDetails.socialMedia.map((social: { name?: string; url?: string }, idx: number) => {
                  const name = social.name?.toUpperCase();
                  const url = social.url;
                  
                  if (name === 'GITHUB') {
                    return (
                      <a
                        key={url || idx}
                        href={isSafeExternalUrl(url) ? url : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-semibold transition-all shadow-xs"
                      >
                        <Github size={14} className="text-slate-500" />
                        GitHub
                      </a>
                    );
                  }
                  if (name === 'LINKEDIN') {
                    return (
                      <a
                        key={url || idx}
                        href={isSafeExternalUrl(url) ? url : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-100 text-blue-600 hover:text-blue-800 rounded-xl text-xs font-semibold transition-all shadow-xs"
                      >
                        <Linkedin size={14} className="text-blue-500" />
                        LinkedIn
                      </a>
                    );
                  }
                  return (
                    <a
                      key={url || idx}
                      href={isSafeExternalUrl(url) ? url : undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-semibold transition-all shadow-xs"
                    >
                      <Globe size={14} className="text-slate-500" />
                      {social.name}
                    </a>
                  );
                })
              ) : (
                <div className="text-xs text-slate-400 bg-slate-50/50 border border-slate-100 rounded-xl p-3 w-full text-center">
                  No social profiles connected.
                </div>
              )}
            </div>
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Admin Badges</h3>
            {userDetails?.adminBadges && userDetails.adminBadges.length > 0 ? (
              <div className="flex flex-col gap-2">
                {userDetails.adminBadges.map((badge: unknown, index: number) => {
                  const typedBadge = badge as UnknownBadge;
                  const bId = typedBadge.id ?? typedBadge.badge?.id ?? typedBadge.badgeId ?? index;
                  const title = typedBadge.name ?? typedBadge.badge?.title ?? typedBadge.badgeTitle ?? 'Admin Badge';
                  const note = typedBadge.description ?? typedBadge.recognitionNote ?? '';
                  const uBadgeId = typedBadge.id ?? typedBadge.userBadgeId ?? typedBadge.badgeId;
                  const type = typedBadge.type;

                  const emoji = type === 'ACADEMIC_EXCELLENCE' ? '🎓'
                    : type === 'TOP_MENTOR' ? '🧑‍🏫'
                    : type === 'COMMUNITY_LEADER' ? '🏆'
                    : type === 'INNOVATOR_AWARD' ? '💡'
                    : (bId === 1 ? '🏆' : bId === 2 ? '👑' : bId === 3 ? '⭐' : bId === 4 ? '🤝' : '🎨');

                  const colorClass = type === 'ACADEMIC_EXCELLENCE' ? 'bg-amber-50 text-amber-800 border-amber-100'
                    : type === 'TOP_MENTOR' ? 'bg-blue-50 text-blue-800 border-blue-100'
                    : type === 'COMMUNITY_LEADER' ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                    : type === 'INNOVATOR_AWARD' ? 'bg-rose-50 text-rose-800 border-rose-100'
                    : (bId === 1 ? 'bg-amber-50 text-amber-800 border-amber-100'
                      : bId === 2 ? 'bg-blue-50 text-blue-800 border-blue-100'
                        : bId === 3 ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                          : bId === 4 ? 'bg-purple-50 text-purple-800 border-purple-100'
                            : 'bg-rose-50 text-rose-800 border-rose-100');

                   return (
                    <div key={uBadgeId || index} className={`flex items-center justify-between p-2.5 rounded-xl border text-sm font-medium transition-all ${colorClass}`}>
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="text-lg flex-shrink-0">{emoji}</span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold truncate">{title}</span>
                          {note && <span className="text-[10px] opacity-70 mt-0.5 truncate">{note}</span>}
                        </div>
                      </div>
                      {type && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-white/60 border border-current/10 uppercase tracking-wider flex-shrink-0 ml-2">
                          {type.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-400 bg-slate-50 border border-slate-100 rounded-lg p-3 text-center">
                No admin badges assigned yet.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 bg-slate-50/50 min-h-screen font-sans text-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">User Directory</h1>
          <p className="text-slate-500 text-xs sm:text-sm">Manage and monitor all active mentors, students, and system staff.</p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            onClick={() => setIsDeleteBadgeModalOpen(true)}
            className="flex items-center gap-2 bg-white  border border-slate-200 hover:border-rose-100 text-slate-600 hover:text-rose-600 px-4 py-2 sm:py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:shadow-sm"
          >
            <Trash2 size={16} />
            Delete Badge
          </button>
          <button
            onClick={() => setIsCreateBadgeModalOpen(true)}
            className="flex items-center gap-2 bg-[var(--primary-500)] hover:bg-[var(--primary-dark)] text-white px-4 py-2 sm:py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:shadow-sm"
          >
            <Award size={16} />
            Create Badge
          </button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-6 flex-1 min-h-0">
        {/* Left Column (Table & Chart) */}
        <div className="flex-1 flex flex-col gap-6 min-h-0 w-full">
          {/* Chart Section */}
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-slate-100">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800">User Traffic</h2>
                <p className="text-slate-400 text-xs">Active users by period</p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 text-sm w-full sm:w-auto">
                <div className="flex bg-slate-100 rounded-lg p-1 self-start sm:self-auto">
                  <button
                    onClick={() => setPeriod('Monthly')}
                    className={`px-3 sm:px-4 py-1.5 rounded-md font-semibold text-xs transition-colors ${period === 'Monthly' ? 'bg-white text-primary-500 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setPeriod('Yearly')}
                    className={`px-3 sm:px-4 py-1.5 rounded-md font-semibold text-xs transition-colors ${period === 'Yearly' ? 'bg-white text-primary-500 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Yearly
                  </button>
                </div>
                <div className="flex items-center justify-between sm:justify-start gap-4">
                  <span className="text-slate-800 font-bold text-[11px] sm:text-xs uppercase tracking-wider whitespace-nowrap">
                    TOTAL USERS
                  </span>
                  <div className="relative min-w-[130px]">
                    <select
                      value={months}
                      onChange={(e) => setMonths(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-semibold text-xs shadow-xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500/20 appearance-none cursor-pointer pr-8"
                    >
                      <option value={3}>Last 3 Months</option>
                      <option value={6}>Last 6 Months</option>
                      <option value={12}>Last 12 Months</option>
                    </select>
                    <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400" />
                  </div>
                </div>
              </div>
            </div>
            
            <div className="h-48 w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="users" radius={[6, 6, 0, 0]} barSize={window.innerWidth < 640 ? 24 : 48}>
                    {chartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === chartData.length - 1 || index === chartData.length - 2 ? '#0f5e8b' : '#93c5fd'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* جدول المستخدمين */}
          <div className="w-full">
            <UserList
              users={users}
              selectedUser={selectedUser}
              setSelectedUser={setSelectedUser}
              page={page}
              size={size}
              totalElements={totalElements}
              totalPages={totalPages}
              allUsersCount={allUsersCount}
              isPageLoading={isPageLoading}
              listErrorMessage={listErrorMessage}
              listLoadingMessage={listLoadingMessage}
              mainFilter={mainFilter}
              roleFilter={roleFilter}
              statusFilter={statusFilter}
              onMainFilterChange={handleMainFilterChange}
              onRoleFilterChange={handleRoleFilterChange}
              onStatusFilterChange={handleStatusFilterChange}
              mentorCount={totalMentors}
              isMentorCountLoading={isMentorsCountLoading}
              isMentorCountError={isMentorsCountError}
              studentCount={totalStudents}
              isStudentCountLoading={isStudentsCountLoading}
              isStudentCountError={isStudentsCountError}
              onPageChange={handlePageChange}
              onSendEmailClick={(user) => {
                setSelectedUser(user);
                setIsEmailModalOpen(true);
              }}
              onAssignBadgeClick={(user) => {
                setSelectedUser(user);
                setIsBadgeModalOpen(true);
              }}
              onShowBadgesClick={(user) => {
                setBadgesListUser(user);
                setBadgesListModalMode('view');
                setIsBadgesListModalOpen(true);
              }}
              onRemoveBadgeClick={(user) => {
                setBadgesListUser(user);
                setBadgesListModalMode('remove');
                setIsBadgesListModalOpen(true);
              }}
            />
          </div>
        </div>

        {/* Right Column - Sidebar (فقط للشاشات الكبيرة جداً Desktop XL >= 1280px) */}
        {selectedUser && (
          <div className="hidden xl:flex xl:w-80 flex-shrink-0 flex-col gap-6 relative">
            {isDetailsLoading && (
              <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-50 flex items-center justify-center rounded-2xl">
                <Loader2 className="animate-spin text-primary-500" size={32} />
              </div>
            )}
            <SidebarContent />
          </div>
        )}

        {/* Slide-over Drawer (للشاشات المتوسطة والصغيرة < 1280px) */}
        {selectedUser && (
          <div className="xl:hidden fixed inset-0 z-50 flex justify-end">
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300"
              role="presentation"
              onClick={() => setSelectedUser(null)}
            />
            <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-y-auto z-10 p-4 sm:p-6 border-l border-slate-100">
              {isDetailsLoading && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-50 flex items-center justify-center">
                  <Loader2 className="animate-spin text-primary-500" size={32} />
                </div>
              )}
              <div className="flex-1 mt-4">
                <SidebarContent />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {selectedUser && (
        <>
          <SendNotificationModal
            isOpen={isNotifModalOpen}
            onClose={() => setIsNotifModalOpen(false)}
            userId={selectedUser.id}
            userName={`${selectedUser.firstName} ${selectedUser.lastName}`}
          />
          <SendEmailModal
            isOpen={isEmailModalOpen}
            onClose={() => setIsEmailModalOpen(false)}
            userId={selectedUser.id}
            userName={`${selectedUser.firstName} ${selectedUser.lastName}`}
          />
          <AssignBadgeModal
            isOpen={isBadgeModalOpen}
            onClose={() => setIsBadgeModalOpen(false)}
            userId={selectedUser.id}
            userName={`${selectedUser.firstName} ${selectedUser.lastName}`}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ADMIN_USER_DETAILS_KEY })}
          />
        </>
      )}

      {badgesListUser && (
        <UserBadgesModal
          isOpen={isBadgesListModalOpen}
          onClose={() => {
            setIsBadgesListModalOpen(false);
            setBadgesListUser(null);
          }}
          userId={badgesListUser.id}
          userName={`${badgesListUser.firstName} ${badgesListUser.lastName}`}
          mode={badgesListModalMode}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ADMIN_USER_DETAILS_KEY })}
        />
      )}

      <CreateBadgeModal
        isOpen={isCreateBadgeModalOpen}
        onClose={() => setIsCreateBadgeModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ADMIN_USER_DETAILS_KEY });
          queryClient.invalidateQueries({ queryKey: ['admin', 'badges', 'all'] });
        }}
      />

      <DeleteBadgeModal
        isOpen={isDeleteBadgeModalOpen}
        onClose={() => setIsDeleteBadgeModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ADMIN_USER_DETAILS_KEY });
          queryClient.invalidateQueries({ queryKey: ['admin', 'badges', 'all'] });
        }}
      />
    </div>
  );
};

export default Users;