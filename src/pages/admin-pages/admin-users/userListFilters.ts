import type {
  AdminUsersEffectiveStatus,
  AdminUsersMainFilter,
  AdminUsersRoleFilter,
  AdminUsersStatusFilter,
} from '../../../types/admin-role-types/admin-dash.types';

export interface EffectiveAdminUsersCriteria {
  role: 'MENTOR' | 'STUDENT' | null;
  status: AdminUsersEffectiveStatus | null;
  hasConflict: boolean;
}

export const deriveAdminUsersCriteria = (
  mainFilter: AdminUsersMainFilter,
  roleFilter: AdminUsersRoleFilter,
  statusFilter: AdminUsersStatusFilter,
): EffectiveAdminUsersCriteria => {
  const mainRole = mainFilter === 'Mentors'
    ? 'MENTOR'
    : mainFilter === 'Students'
      ? 'STUDENT'
      : null;
  const dropdownRole = roleFilter === 'All' ? null : roleFilter;
  const hasRoleConflict = mainRole !== null && dropdownRole !== null && mainRole !== dropdownRole;

  const mainStatus: AdminUsersEffectiveStatus | null = mainFilter === 'Banned' ? 'INACTIVE' : null;
  const dropdownStatus: AdminUsersEffectiveStatus | null = statusFilter === 'Active'
    ? 'ACTIVE'
    : statusFilter === 'Inactive'
      ? 'INACTIVE'
      : null;
  const hasStatusConflict = mainStatus !== null && dropdownStatus !== null && mainStatus !== dropdownStatus;

  return {
    role: hasRoleConflict ? null : (mainRole ?? dropdownRole),
    status: hasStatusConflict ? null : (mainStatus ?? dropdownStatus),
    hasConflict: hasRoleConflict || hasStatusConflict,
  };
};
