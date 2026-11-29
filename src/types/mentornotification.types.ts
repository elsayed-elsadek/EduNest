
import { formatTimeAgo } from '../utils/formatTimeago';

export type NotificationType =
  | 'announcement'
  | 'quiz'
  | 'session'
  | 'task'
  | 'project'
  | 'support'
  | 'badge'
  | 'certificate'
  | 'live_session'
  | 'mentorship'
  | 'review';

export const NOTIFICATION_TYPES: Record<string, NotificationType> = {
  ANNOUNCEMENT: 'announcement',
  QUIZ: 'quiz',
  SESSION: 'session',
  TASK: 'task',
  PROJECT: 'project',
  SUPPORT: 'support',
  BADGE: 'badge',
  CERTIFICATE: 'certificate',
  LIVE_SESSION: 'live_session',
  MENTORSHIP: 'mentorship',
  REVIEW: 'review',
} as const;


export type NotificationApiType =
  | 'ANNOUNCEMENT'
  | 'QUIZ'
  | 'SESSION'
  | 'TASK'
  | 'PROJECT'
  | 'SUPPORT'
  | 'BADGE'
  | 'CERTIFICATE'
  | 'LIVE_SESSION'
  | 'MENTORSHIP'
  | 'REVIEW';

// REST DTO aligned with OpenAPI: GET /api/v1/notifications, /unread
export interface NotificationApiDto {
  id: string;
  title: string;
  content: string;
  type: NotificationApiType | string;
  read: boolean;
  time: string;
}

// WebSocket payloads may differ from REST; keep tolerant typing separate.
export interface NotificationSocketDto {
  id: string | number;
  title: string;
  content: string;
  type: NotificationApiType | string;
  read: boolean;
  time: string;
}

// Paginated wrapper — bare PageResponse (no apiResponse envelope)
export interface PaginatedNotifications {
  content: NotificationApiDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  isNew: boolean;
  rawTime: string;  // ← ISO timestamp for dynamic formatting
  timestamp?: string;  // ← deprecated; kept for backward compat
  actionLabel?: string;
  actionUrl?: string;
}

export interface NotificationStats {
  total: number;
  unread: number;
}

const TYPE_MAP: Record<NotificationApiType | string, NotificationType> = {
  ANNOUNCEMENT: NOTIFICATION_TYPES.ANNOUNCEMENT,
  QUIZ: NOTIFICATION_TYPES.QUIZ,
  SESSION: NOTIFICATION_TYPES.SESSION,
  TASK: NOTIFICATION_TYPES.TASK,
  PROJECT: NOTIFICATION_TYPES.PROJECT,
  SUPPORT: NOTIFICATION_TYPES.SUPPORT,
  BADGE: NOTIFICATION_TYPES.BADGE,
  CERTIFICATE: NOTIFICATION_TYPES.CERTIFICATE,
  LIVE_SESSION: NOTIFICATION_TYPES.LIVE_SESSION,
  MENTORSHIP: NOTIFICATION_TYPES.MENTORSHIP,
  REVIEW: NOTIFICATION_TYPES.REVIEW,
};

export const toUiNotification = (
  dto: NotificationApiDto | NotificationSocketDto,
): Notification => ({
  id: String(dto.id),
  type: TYPE_MAP[dto.type] ?? NOTIFICATION_TYPES.ANNOUNCEMENT,
  title: dto.title,
  message: dto.content,
  isRead: dto.read,
  isNew: !dto.read,
  rawTime: dto.time,  // ← store raw ISO time; component formats it dynamically
  timestamp: formatTimeAgo(dto.time),  // ← fallback for backward compat
});