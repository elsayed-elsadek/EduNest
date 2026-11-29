import { parseApiError, type NormalizedApiError } from '../../../../services/errors';
import type { Notification } from '../../../../types/mentornotification.types';

export interface PaginationMeta {
  page: number;
  totalPages: number;
  totalElements: number;
}

export const DEFAULT_PAGINATION: PaginationMeta = {
  page: 0,
  totalPages: 1,
  totalElements: 0,
};

export function getErrorMessage(e: unknown): string {
  if (!e) return 'Failed to load data';

  // The api interceptor attaches the normalized EB-12 error; services that
  // throw the raw response body are handled by parseApiError as well.
  const attached = (e as { normalized?: NormalizedApiError } | null)?.normalized;
  const message = (attached ?? parseApiError(e)).message;

  return message || 'Failed to load data';
}

export function parsePaginationMeta(raw: Record<string, unknown>, page: number): PaginationMeta {
  return {
    page:          Number(raw.page          ?? page),
    totalPages:    Number(raw.totalPages    ?? 1),
    totalElements: Number(raw.totalElements ?? 0),
  };
}

export type NotificationSetter = (updater: (prev: Notification[]) => Notification[] ) => void;
