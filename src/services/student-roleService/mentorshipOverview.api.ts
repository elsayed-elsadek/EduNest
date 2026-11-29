import { useQuery } from '@tanstack/react-query';
import api from '../api';
import { getAssetUrl } from '../../config/env';
import type {
  MentorshipOverviewApiResponse,
  MentorshipOverviewEnrolled,
} from '../../types/student-role-types/studentMentorshipTypes';

// Helper: Ensures URLs are absolute
const normalizeImageUrl = (value?: string | null): string | null => {
  if (!value || value.trim() === '') return null;
  return getAssetUrl(value) ?? null;
};

// Map Overview Data
const mapMentorshipOverview = (payload: Record<string, unknown>): MentorshipOverviewEnrolled => {
  const tags = Array.isArray(payload.tags) ? payload.tags.map(String) : [];
  const whatWillLearn = Array.isArray(payload.whatWillLearn) ? payload.whatWillLearn.map(String) : [];

  const progress = (payload.progress ?? {}) as Record<string, unknown>;
  const upcomingItems = (payload.upcomingItems ?? {}) as Record<string, unknown>;

  return {
    id: String(payload.id ?? ''),
    title: String(payload.title ?? 'Untitled Mentorship'),
    subtitle: String(payload.subtitle ?? ''),
    description: String(payload.description ?? ''),
    category: String(payload.category ?? 'General'),
    coverImageUrl: normalizeImageUrl(String(payload.coverImageUrl ?? '')),
    whatWillLearn,
    tags,
    mentorName: String(payload.mentorName ?? 'Mentor'),
    mentorEmail: String(payload.mentorEmail ?? ''),
    mentorProfileImageUrl: normalizeImageUrl(String(payload.mentorProfileImageUrl ?? '')),
    mentorJobTitle: String(payload.mentorJobTitle ?? ''),
    mentorYearsOfExperience: Number(payload.mentorYearsOfExperience ?? 0),
    progress: {
      totalTasks: Number(progress.totalTasks ?? 0),
      completedTasks: Number(progress.completedTasks ?? 0),
      totalQuizzes: Number(progress.totalQuizzes ?? 0),
      completedQuizzes: Number(progress.completedQuizzes ?? 0),
      totalProjects: Number(progress.totalProjects ?? 0),
      completedProjects: Number(progress.completedProjects ?? 0),
      progressPercentage: Number(progress.progressPercentage ?? 0),
    },
    upcomingItems: {
      content: Array.isArray(upcomingItems.content)
        ? upcomingItems.content.map((item: Record<string, unknown>) => {
            const itemType = String(item.type ?? 'SESSION').toUpperCase();
            const validTypes = ['SESSION', 'QUIZ', 'PROJECT', 'ASSIGNMENT'] as const;
            type UpcomingContentType = (typeof validTypes)[number];
            const type: UpcomingContentType = validTypes.includes(itemType as UpcomingContentType)
              ? (itemType as UpcomingContentType)
              : 'SESSION';

            return {
              id: Number(item.id ?? 0),
              title: String(item.title ?? ''),
              type,
              dueDate: String(item.dueDate ?? ''),
              mentorshipId: String(item.mentorshipId ?? ''),
              mentorshipTitle: String(item.mentorshipTitle ?? ''),
              weekId: Number(item.weekId ?? 0),
              weekTitle: String(item.weekTitle ?? ''),
              points: item.points == null ? null : Number(item.points),
            };
          })
        : [],
      page: Number(upcomingItems.page ?? 0),
      size: Number(upcomingItems.size ?? 5),
      totalElements: Number(upcomingItems.totalElements ?? 0),
      totalPages: Number(upcomingItems.totalPages ?? 0),
    },
  };
};

// Query Keys
export const mentorshipOverviewKeys = {
  detail: (mentorshipId: string | number) => ['mentorshipOverview', mentorshipId] as const,
  /** BC-09 Batch 3: separate key so pending checkout status is not cached as a full overview. */
  enrollmentStatus: (mentorshipId: string | number) =>
    ['mentorshipOverview', 'checkout-status', mentorshipId] as const,
};

const OVERVIEW_PARAMS = {
  topMentorshipsLimit: 0, // Don't fetch top mentorships for overview
  UpcomingPage: 0,
  UpcomingSize: 5,
} as const;

/**
 * Shared endpoint construction. Both the existing overview consumers and the
 * checkout status fetcher must hit the same protected endpoint; only the
 * interpretation of `afterEnroll` differs.
 */
const requestMentorshipOverview = async (
  mentorshipId: string | number,
  signal?: AbortSignal
) => {
  const { data } = await api.get<MentorshipOverviewApiResponse>(
    `/api/v1/student/mentorships/${mentorshipId}/overview`,
    {
      params: { ...OVERVIEW_PARAMS },
      signal,
    }
  );

  return data?.apiResponse?.mentorship ?? null;
};

/**
 * BC-09 Batch 3 — raw enrollment status for checkout return polling.
 *
 * Unlike `fetchMentorshipOverview`, this does NOT throw when `afterEnroll` is
 * null: null is the documented pending state while the webhook is processing.
 * Confirmed enrollment is `afterEnroll !== null` only.
 */
export interface MentorshipEnrollmentStatus {
  isEnrolled: boolean;
  afterEnroll: MentorshipOverviewEnrolled | null;
}

export const fetchMentorshipEnrollmentStatus = async (
  mentorshipId: string | number,
  signal?: AbortSignal
): Promise<MentorshipEnrollmentStatus> => {
  const mentorship = await requestMentorshipOverview(mentorshipId, signal);
  const afterEnroll = mentorship?.afterEnroll ?? null;

  return {
    isEnrolled: afterEnroll !== null,
    afterEnroll,
  };
};

// Fetch Function — existing overview behavior is preserved (throws when not enrolled).
export const fetchMentorshipOverview = async (
  mentorshipId: string | number,
  signal?: AbortSignal
): Promise<MentorshipOverviewEnrolled> => {
  const mentorship = await requestMentorshipOverview(mentorshipId, signal);
  const afterEnrollData = mentorship?.afterEnroll as Record<string, unknown> | null;

  if (!afterEnrollData) {
    throw new Error('Mentorship overview not found. You may not be enrolled in this mentorship.');
  }

  return mapMentorshipOverview(afterEnrollData);
};

// React Query Hook
export const useMentorshipOverview = (mentorshipId: string | number, enabled = true) => {
  return useQuery({
    queryKey: mentorshipOverviewKeys.detail(mentorshipId),
    queryFn: ({ signal }) => fetchMentorshipOverview(mentorshipId, signal),
    enabled: enabled && !!mentorshipId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
};
