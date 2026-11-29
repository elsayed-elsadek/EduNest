import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../api', () => ({ default: { get: getMock } }));

import {
  fetchMentorshipEnrollmentStatus,
  fetchMentorshipOverview,
  mentorshipOverviewKeys,
} from '../mentorshipOverview.api';

const MENTORSHIP_ID = '4e94db37-c724-4beb-a7a5-4136aa64b7d9';
const ENDPOINT = `/api/v1/student/mentorships/${MENTORSHIP_ID}/overview`;
const EXPECTED_CONFIG = {
  params: { topMentorshipsLimit: 0, UpcomingPage: 0, UpcomingSize: 5 },
  signal: undefined,
};

describe('checkout enrollment status API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockReset();
  });

  it('uses the verified overview endpoint and a dedicated status query key', async () => {
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: null, afterEnroll: null } } },
    });

    await fetchMentorshipEnrollmentStatus(MENTORSHIP_ID);

    expect(getMock).toHaveBeenCalledWith(ENDPOINT, EXPECTED_CONFIG);
    expect(mentorshipOverviewKeys.enrollmentStatus(MENTORSHIP_ID)).toEqual([
      'mentorshipOverview',
      'checkout-status',
      MENTORSHIP_ID,
    ]);
  });

  it('passes an AbortSignal through to the API client', async () => {
    const controller = new AbortController();
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: null, afterEnroll: null } } },
    });

    await fetchMentorshipEnrollmentStatus(MENTORSHIP_ID, controller.signal);

    expect(getMock).toHaveBeenCalledWith(ENDPOINT, { ...EXPECTED_CONFIG, signal: controller.signal });
  });

  it('returns a pending result when afterEnroll is null', async () => {
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: {}, afterEnroll: null } } },
    });

    await expect(fetchMentorshipEnrollmentStatus(MENTORSHIP_ID)).resolves.toEqual({
      isEnrolled: false,
      afterEnroll: null,
    });
  });

  it('returns a confirmed result when afterEnroll is an object', async () => {
    const afterEnroll = {
      id: MENTORSHIP_ID,
      title: 'Paid mentorship',
      subtitle: '',
      description: '',
      category: 'Testing',
      coverImageUrl: null,
      whatWillLearn: [],
      tags: [],
      mentorName: 'Mentor',
      mentorEmail: 'mentor@example.com',
      mentorProfileImageUrl: null,
      mentorJobTitle: '',
      mentorYearsOfExperience: 0,
      progress: {
        totalTasks: 0,
        completedTasks: 0,
        totalQuizzes: 0,
        completedQuizzes: 0,
        totalProjects: 0,
        completedProjects: 0,
        progressPercentage: 0,
      },
      upcomingItems: {
        content: [],
        page: 0,
        size: 5,
        totalElements: 0,
        totalPages: 0,
      },
    };
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: null, afterEnroll } } },
    });

    await expect(fetchMentorshipEnrollmentStatus(MENTORSHIP_ID)).resolves.toEqual({
      isEnrolled: true,
      afterEnroll,
    });
  });

  it.each([
    {
      label: 'network failure',
      error: { code: 'ERR_NETWORK', message: 'Network Error' },
      match: { code: 'ERR_NETWORK' },
    },
    {
      label: 'temporary 5xx',
      error: {
        response: {
          status: 503,
          data: { errorCode: 'ERR_INTERNAL_SYSTEM', message: 'Temporarily unavailable' },
        },
      },
      match: { response: { status: 503 } },
    },
    {
      label: 'authentication failure',
      error: {
        response: {
          status: 401,
          data: { errorCode: 'ERR_UNAUTHENTICATED', message: 'Please log in' },
        },
      },
      match: { response: { status: 401 } },
    },
  ])('propagates a $label without converting it to enrollment', async ({ error, match }) => {
    getMock.mockRejectedValue(error);

    await expect(fetchMentorshipEnrollmentStatus(MENTORSHIP_ID)).rejects.toMatchObject(match);
  });

  it('preserves the existing overview behavior: null afterEnroll still throws', async () => {
    getMock.mockResolvedValue({
      data: { apiResponse: { mentorship: { beforeEnroll: {}, afterEnroll: null } } },
    });

    await expect(fetchMentorshipOverview(MENTORSHIP_ID)).rejects.toThrow(
      'Mentorship overview not found. You may not be enrolled in this mentorship.'
    );
  });

  it('preserves the existing overview mapping for confirmed enrollments', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: null,
            afterEnroll: { id: MENTORSHIP_ID, title: 'Existing overview' },
          },
        },
      },
    });

    const overview = await fetchMentorshipOverview(MENTORSHIP_ID);

    expect(overview.id).toBe(MENTORSHIP_ID);
    expect(overview.title).toBe('Existing overview');
    expect(getMock).toHaveBeenCalledWith(ENDPOINT, EXPECTED_CONFIG);
    expect(mentorshipOverviewKeys.detail(MENTORSHIP_ID)).toEqual([
      'mentorshipOverview',
      MENTORSHIP_ID,
    ]);
  });
});
